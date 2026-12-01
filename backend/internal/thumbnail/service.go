package thumbnail

import (
	"context"
	"fmt"
	"log/slog"
	"strings"
	"time"
	"unicode/utf8"

	"github.com/postpilot/backend/internal/platform/ids"
)

type Service struct {
	store      Store
	objects    Objects
	references References
	limits     Limits
	now        func() time.Time
	newID      func() string
}

// NewService takes every collaborator it needs. The References port is the one optional
// behaviour: absent, nothing else holds an image (see WithReferences).
func NewService(store Store, objects Objects, limits Limits) *Service {
	return &Service{store: store, objects: objects, references: noReferences{}, limits: limits, now: time.Now, newID: newID}
}

// Limits returns the active ceilings used when importing or editing a template.
func (s *Service) Limits() Limits { return s.limits }

// WithReferences sets the holders of stored images; the post-facing contexts supply it.
func (s *Service) WithReferences(r References) *Service {
	if r != nil {
		s.references = r
	}
	return s
}

func (s *Service) List(ctx context.Context, userID string) ([]Template, error) {
	return s.store.List(ctx, userID)
}

func (s *Service) Get(ctx context.Context, userID, id string) (Template, error) {
	if strings.TrimSpace(id) == "" {
		return Template{}, ErrNotFound
	}
	return s.store.Get(ctx, userID, id)
}

func (s *Service) Create(ctx context.Context, userID string, d Draft) (Template, error) {
	name, err := s.validName(d.Name)
	if err != nil {
		return Template{}, err
	}
	request, err := s.validRequest(d.Request)
	if err != nil {
		return Template{}, err
	}
	if !d.Words.Valid() {
		return Template{}, ErrWordsInvalid
	}
	custom, err := s.validCustomWords(d.CustomWords)
	if err != nil {
		return Template{}, err
	}
	now := s.now().UTC()
	t := Template{
		ID: s.newID(), UserID: userID, Name: name, Request: request, Words: d.Words, CustomWords: custom,
		CreatedAt: now, UpdatedAt: now,
	}
	if err := s.store.Insert(ctx, t); err != nil {
		return Template{}, err
	}
	return t, nil
}

func (s *Service) Update(ctx context.Context, userID, id string, patch Patch) (Template, error) {
	if strings.TrimSpace(id) == "" {
		return Template{}, ErrNotFound
	}
	if patch.Name != nil {
		name, err := s.validName(*patch.Name)
		if err != nil {
			return Template{}, err
		}
		patch.Name = &name
	}
	if patch.Request != nil {
		request, err := s.validRequest(*patch.Request)
		if err != nil {
			return Template{}, err
		}
		patch.Request = &request
	}
	if patch.Words != nil && !patch.Words.Valid() {
		return Template{}, ErrWordsInvalid
	}
	if patch.CustomWords != nil {
		custom, err := s.validCustomWords(*patch.CustomWords)
		if err != nil {
			return Template{}, err
		}
		patch.CustomWords = &custom
	}
	return s.store.Update(ctx, userID, id, patch, s.now().UTC())
}

// Delete removes the template and its examples, then deletes the stored images nothing else
// holds (THUMB-11).
func (s *Service) Delete(ctx context.Context, userID, id string) error {
	if strings.TrimSpace(id) == "" {
		return ErrNotFound
	}
	keys, err := s.store.Delete(ctx, userID, id)
	if err != nil {
		return err
	}
	s.release(ctx, userID, keys)
	return nil
}

// RemoveExample removes one example, and its images when nothing else holds them.
func (s *Service) RemoveExample(ctx context.Context, userID, templateID, exampleID string) (Template, error) {
	if strings.TrimSpace(templateID) == "" || strings.TrimSpace(exampleID) == "" {
		return Template{}, ErrNotFound
	}
	keys, err := s.store.RemoveExample(ctx, userID, templateID, exampleID)
	if err != nil {
		return Template{}, err
	}
	s.release(ctx, userID, keys)
	return s.store.Get(ctx, userID, templateID)
}

// AddExample is the run's way in: the caller has already written the two objects under
// ExampleKeys and hands over the finished example. The keys must sit under the owner's own
// example prefix, so a run cannot attach another account's image.
func (s *Service) AddExample(ctx context.Context, userID, templateID string, e Example) (Example, error) {
	if strings.TrimSpace(templateID) == "" || strings.TrimSpace(e.ID) == "" {
		return Example{}, ErrNotFound
	}
	prefix := ExamplePrefix(userID, e.ID)
	if !strings.HasPrefix(e.BeforeKey, prefix) || !strings.HasPrefix(e.AfterKey, prefix) {
		return Example{}, ErrExampleKeys
	}
	e.TemplateID, e.UserID = templateID, userID
	e.CreatedAt = s.now().UTC()
	return s.store.AddExample(ctx, userID, templateID, e)
}

// ViewURL signs a short-lived read URL for one stored image.
func (s *Service) ViewURL(ctx context.Context, key string) (string, error) {
	return s.objects.PresignGet(ctx, key, ViewURLTTL)
}

// release deletes the objects nothing else holds. The rows are already gone, so a failure
// here leaves an orphan object rather than a broken template; it is logged, not returned. An
// object a holder still names is kept, and so is one whose holder cannot be asked.
func (s *Service) release(ctx context.Context, userID string, keys []string) {
	for _, key := range keys {
		held, err := s.references.Referenced(ctx, userID, key)
		if err != nil {
			slog.Warn("thumbnail: keeping an image whose holders could not be read", "key", key, "err", err)
			continue
		}
		if held {
			continue
		}
		if err := s.objects.Delete(ctx, key); err != nil {
			slog.Warn("thumbnail: could not delete an unreferenced image", "key", key, "err", err)
		}
	}
}

func (s *Service) validName(value string) (string, error) {
	name := strings.TrimSpace(value)
	if name == "" {
		return "", ErrNameRequired
	}
	if chars := utf8.RuneCountInString(name); chars > s.limits.NameMaxChars {
		return "", &FieldTooLongError{Field: FieldName, Chars: chars, Max: s.limits.NameMaxChars}
	}
	return name, nil
}

func (s *Service) validRequest(value string) (string, error) {
	request := strings.TrimSpace(value)
	if request == "" {
		return "", ErrRequestRequired
	}
	if chars := utf8.RuneCountInString(request); chars > s.limits.RequestMaxChars {
		return "", &FieldTooLongError{Field: FieldRequest, Chars: chars, Max: s.limits.RequestMaxChars}
	}
	return request, nil
}

func (s *Service) validCustomWords(value string) (string, error) {
	words := strings.TrimSpace(value)
	if chars := utf8.RuneCountInString(words); chars > s.limits.CustomWordsMaxChars {
		return "", &FieldTooLongError{Field: FieldCustomWords, Chars: chars, Max: s.limits.CustomWordsMaxChars}
	}
	return words, nil
}

func newID() string {
	id, err := ids.NewHex128()
	if err != nil {
		panic(fmt.Sprintf("thumbnail: cannot read random bytes for an id: %v", err))
	}
	return id
}
