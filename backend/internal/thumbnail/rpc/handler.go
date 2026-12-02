// Package rpc is the thumbnail context's authenticated Connect edge.
package rpc

import (
	"context"
	"errors"
	"strconv"
	"time"

	"connectrpc.com/connect"

	authactor "github.com/postpilot/backend/internal/auth/rpc/actor"
	postpilotv1 "github.com/postpilot/backend/internal/gen/postpilot/v1"
	"github.com/postpilot/backend/internal/plan"
	"github.com/postpilot/backend/internal/platform/rpcserver"
	"github.com/postpilot/backend/internal/thumbnail"
	"github.com/postpilot/backend/internal/usage"
)

const timeLayout = "2006-01-02T15:04:05.000000000Z07:00"

type Handler struct {
	service *thumbnail.Service
	photos  *thumbnail.Photos
	runs    *thumbnail.Runs
	posts   *thumbnail.PostThumbnails
}

func NewHandler(service *thumbnail.Service, photos *thumbnail.Photos, runs *thumbnail.Runs, posts *thumbnail.PostThumbnails) *Handler {
	return &Handler{service: service, photos: photos, runs: runs, posts: posts}
}

func (h *Handler) ListThumbnailTemplates(ctx context.Context, _ *connect.Request[postpilotv1.ListThumbnailTemplatesRequest]) (*connect.Response[postpilotv1.ListThumbnailTemplatesResponse], error) {
	userID, err := authactor.ActingUser(ctx)
	if err != nil {
		return nil, err
	}
	templates, err := h.service.List(ctx, userID)
	if err != nil {
		return nil, toConnectError("list thumbnail templates", err)
	}
	out := make([]*postpilotv1.ThumbnailTemplate, 0, len(templates))
	for _, t := range templates {
		view, err := h.toProto(ctx, t)
		if err != nil {
			return nil, toConnectError("list thumbnail templates", err)
		}
		out = append(out, view)
	}
	return connect.NewResponse(&postpilotv1.ListThumbnailTemplatesResponse{Templates: out}), nil
}

func (h *Handler) GetThumbnailTemplate(ctx context.Context, req *connect.Request[postpilotv1.GetThumbnailTemplateRequest]) (*connect.Response[postpilotv1.GetThumbnailTemplateResponse], error) {
	userID, err := authactor.ActingUser(ctx)
	if err != nil {
		return nil, err
	}
	t, err := h.service.Get(ctx, userID, req.Msg.GetId())
	if err != nil {
		return nil, toConnectError("get thumbnail template", err)
	}
	view, err := h.toProto(ctx, t)
	if err != nil {
		return nil, toConnectError("get thumbnail template", err)
	}
	return connect.NewResponse(&postpilotv1.GetThumbnailTemplateResponse{Template: view}), nil
}

func (h *Handler) CreateThumbnailTemplate(ctx context.Context, req *connect.Request[postpilotv1.CreateThumbnailTemplateRequest]) (*connect.Response[postpilotv1.CreateThumbnailTemplateResponse], error) {
	userID, err := authactor.ActingUser(ctx)
	if err != nil {
		return nil, err
	}
	words, err := fromProtoWords(req.Msg.GetWords())
	if err != nil {
		return nil, toConnectError("create thumbnail template", err)
	}
	created, err := h.service.Create(ctx, userID, thumbnail.Draft{
		Name: req.Msg.GetName(), Request: req.Msg.GetRequest(), Words: words, CustomWords: req.Msg.GetCustomWords(),
	})
	if err != nil {
		return nil, toConnectError("create thumbnail template", err)
	}
	view, err := h.toProto(ctx, created)
	if err != nil {
		return nil, toConnectError("create thumbnail template", err)
	}
	return connect.NewResponse(&postpilotv1.CreateThumbnailTemplateResponse{Template: view}), nil
}

func (h *Handler) UpdateThumbnailTemplate(ctx context.Context, req *connect.Request[postpilotv1.UpdateThumbnailTemplateRequest]) (*connect.Response[postpilotv1.UpdateThumbnailTemplateResponse], error) {
	userID, err := authactor.ActingUser(ctx)
	if err != nil {
		return nil, err
	}
	// Presence is the edit unit: an omitted field is never written.
	patch := thumbnail.Patch{Name: req.Msg.Name, Request: req.Msg.Request, CustomWords: req.Msg.CustomWords}
	if req.Msg.Words != nil {
		words, err := fromProtoWords(req.Msg.GetWords())
		if err != nil {
			return nil, toConnectError("update thumbnail template", err)
		}
		patch.Words = &words
	}
	updated, err := h.service.Update(ctx, userID, req.Msg.GetId(), patch)
	if err != nil {
		return nil, toConnectError("update thumbnail template", err)
	}
	view, err := h.toProto(ctx, updated)
	if err != nil {
		return nil, toConnectError("update thumbnail template", err)
	}
	return connect.NewResponse(&postpilotv1.UpdateThumbnailTemplateResponse{Template: view}), nil
}

func (h *Handler) DeleteThumbnailTemplate(ctx context.Context, req *connect.Request[postpilotv1.DeleteThumbnailTemplateRequest]) (*connect.Response[postpilotv1.DeleteThumbnailTemplateResponse], error) {
	userID, err := authactor.ActingUser(ctx)
	if err != nil {
		return nil, err
	}
	if err := h.service.Delete(ctx, userID, req.Msg.GetId()); err != nil {
		return nil, toConnectError("delete thumbnail template", err)
	}
	return connect.NewResponse(&postpilotv1.DeleteThumbnailTemplateResponse{}), nil
}

func (h *Handler) RemoveThumbnailExample(ctx context.Context, req *connect.Request[postpilotv1.RemoveThumbnailExampleRequest]) (*connect.Response[postpilotv1.RemoveThumbnailExampleResponse], error) {
	userID, err := authactor.ActingUser(ctx)
	if err != nil {
		return nil, err
	}
	t, err := h.service.RemoveExample(ctx, userID, req.Msg.GetTemplateId(), req.Msg.GetExampleId())
	if err != nil {
		return nil, toConnectError("remove thumbnail example", err)
	}
	view, err := h.toProto(ctx, t)
	if err != nil {
		return nil, toConnectError("remove thumbnail example", err)
	}
	return connect.NewResponse(&postpilotv1.RemoveThumbnailExampleResponse{Template: view}), nil
}

// CreateThumbnailPhotoUpload presigns one PUT for the acting owner and records it pending.
func (h *Handler) CreateThumbnailPhotoUpload(ctx context.Context, req *connect.Request[postpilotv1.CreateThumbnailPhotoUploadRequest]) (*connect.Response[postpilotv1.CreateThumbnailPhotoUploadResponse], error) {
	userID, err := authactor.ActingUser(ctx)
	if err != nil {
		return nil, err
	}
	upload, err := h.photos.Create(ctx, userID, req.Msg.GetFilename())
	if err != nil {
		return nil, toConnectError("create thumbnail photo upload", err)
	}
	return connect.NewResponse(&postpilotv1.CreateThumbnailPhotoUploadResponse{
		UploadId: upload.Photo.ID, PutUrl: upload.PutURL, ContentType: upload.ContentType, ExpiresAt: formatTime(upload.PutExpires),
	}), nil
}

// ConfirmThumbnailPhotoUpload records the landed object as a ready photo and answers with a
// view URL, so the owner sees what was uploaded without listing again.
func (h *Handler) ConfirmThumbnailPhotoUpload(ctx context.Context, req *connect.Request[postpilotv1.ConfirmThumbnailPhotoUploadRequest]) (*connect.Response[postpilotv1.ConfirmThumbnailPhotoUploadResponse], error) {
	userID, err := authactor.ActingUser(ctx)
	if err != nil {
		return nil, err
	}
	photo, err := h.photos.Confirm(ctx, userID, req.Msg.GetUploadId(), int64(req.Msg.GetWidth()), int64(req.Msg.GetHeight()))
	if err != nil {
		return nil, toConnectError("confirm thumbnail photo upload", err)
	}
	view, err := h.photoToProto(ctx, photo)
	if err != nil {
		return nil, toConnectError("confirm thumbnail photo upload", err)
	}
	return connect.NewResponse(&postpilotv1.ConfirmThumbnailPhotoUploadResponse{Photo: view}), nil
}

// ListThumbnailPhotos lists the caller's ready photos, newest first.
func (h *Handler) ListThumbnailPhotos(ctx context.Context, _ *connect.Request[postpilotv1.ListThumbnailPhotosRequest]) (*connect.Response[postpilotv1.ListThumbnailPhotosResponse], error) {
	userID, err := authactor.ActingUser(ctx)
	if err != nil {
		return nil, err
	}
	photos, err := h.photos.List(ctx, userID)
	if err != nil {
		return nil, toConnectError("list thumbnail photos", err)
	}
	out := make([]*postpilotv1.ThumbnailPhoto, 0, len(photos))
	for _, photo := range photos {
		view, err := h.photoToProto(ctx, photo)
		if err != nil {
			return nil, toConnectError("list thumbnail photos", err)
		}
		out = append(out, view)
	}
	return connect.NewResponse(&postpilotv1.ListThumbnailPhotosResponse{Photos: out}), nil
}

// DeleteThumbnailPhoto takes the caller's kept photo away.
func (h *Handler) DeleteThumbnailPhoto(ctx context.Context, req *connect.Request[postpilotv1.DeleteThumbnailPhotoRequest]) (*connect.Response[postpilotv1.DeleteThumbnailPhotoResponse], error) {
	userID, err := authactor.ActingUser(ctx)
	if err != nil {
		return nil, err
	}
	if err := h.photos.Delete(ctx, userID, req.Msg.GetPhotoId()); err != nil {
		return nil, toConnectError("delete thumbnail photo", err)
	}
	return connect.NewResponse(&postpilotv1.DeleteThumbnailPhotoResponse{}), nil
}

// photoToProto signs the photo's key into a short-lived view URL; the key never crosses the wire.
func (h *Handler) photoToProto(ctx context.Context, photo thumbnail.Photo) (*postpilotv1.ThumbnailPhoto, error) {
	url, expires, err := h.photos.ViewURL(ctx, photo.Key)
	if err != nil {
		return nil, err
	}
	return &postpilotv1.ThumbnailPhoto{
		Id: photo.ID, Filename: photo.Filename, Width: int32(photo.Width), Height: int32(photo.Height),
		ViewUrl: url, ViewExpiresAt: formatTime(expires),
	}, nil
}

func formatTime(t time.Time) string { return t.UTC().Format(timeLayout) }

// toProto is the one place a template becomes a message: each example's two keys are signed
// into short-lived view URLs here, so a key never crosses the wire.
func (h *Handler) toProto(ctx context.Context, t thumbnail.Template) (*postpilotv1.ThumbnailTemplate, error) {
	examples := make([]*postpilotv1.ThumbnailExample, 0, len(t.Examples))
	for _, e := range t.Examples {
		before, err := h.service.ViewURL(ctx, e.BeforeKey)
		if err != nil {
			return nil, err
		}
		after, err := h.service.ViewURL(ctx, e.AfterKey)
		if err != nil {
			return nil, err
		}
		examples = append(examples, &postpilotv1.ThumbnailExample{Id: e.ID, BeforeUrl: before, AfterUrl: after, Words: e.Words})
	}
	return &postpilotv1.ThumbnailTemplate{
		Id: t.ID, Name: t.Name, Request: t.Request, Words: toProtoWords(t.Words), CustomWords: t.CustomWords,
		Examples: examples, UpdatedAt: formatTime(t.UpdatedAt),
	}, nil
}

func toProtoWords(w thumbnail.Words) postpilotv1.ThumbnailWords {
	switch w {
	case thumbnail.WordsTitle:
		return postpilotv1.ThumbnailWords_THUMBNAIL_WORDS_TITLE
	case thumbnail.WordsCustom:
		return postpilotv1.ThumbnailWords_THUMBNAIL_WORDS_CUSTOM
	case thumbnail.WordsNone:
		return postpilotv1.ThumbnailWords_THUMBNAIL_WORDS_NONE
	}
	return postpilotv1.ThumbnailWords_THUMBNAIL_WORDS_UNSPECIFIED
}

// fromProtoWords has no fallback: an unspecified or unknown value is refused, never mapped
// to a default (ARCH-3).
func fromProtoWords(w postpilotv1.ThumbnailWords) (thumbnail.Words, error) {
	switch w {
	case postpilotv1.ThumbnailWords_THUMBNAIL_WORDS_TITLE:
		return thumbnail.WordsTitle, nil
	case postpilotv1.ThumbnailWords_THUMBNAIL_WORDS_CUSTOM:
		return thumbnail.WordsCustom, nil
	case postpilotv1.ThumbnailWords_THUMBNAIL_WORDS_NONE:
		return thumbnail.WordsNone, nil
	}
	return "", thumbnail.ErrWordsInvalid
}

func toConnectError(op string, err error) error {
	// A run's plan and credit refusals come from the job-enqueue hold and translate as every
	// other admitted job's do.
	if access, ok := usage.ModelAccessFailure(err); ok {
		return rpcserver.AppErrorFrom(connect.CodeFailedPrecondition, access)
	}
	var credits *plan.InsufficientCreditsError
	if errors.As(err, &credits) {
		return rpcserver.AppErrorFrom(connect.CodeResourceExhausted, credits)
	}
	var tooLong *thumbnail.FieldTooLongError
	switch {
	case errors.Is(err, thumbnail.ErrRunModelUnavailable):
		return rpcserver.NewAppError(connect.CodeFailedPrecondition, "the thumbnail stage has no usable model", postpilotv1.FailureReason_MODEL_UNAVAILABLE, nil)
	case errors.Is(err, thumbnail.ErrRunInvalid):
		return rpcserver.NewAppError(connect.CodeInvalidArgument, "a run needs one photo, a request and the words its choice names", postpilotv1.FailureReason_THUMBNAIL_REQUEST_REQUIRED, nil)
	case errors.Is(err, thumbnail.ErrRunRunning):
		return rpcserver.NewAppError(connect.CodeFailedPrecondition, "a thumbnail run is already running", postpilotv1.FailureReason_GENERATION_ALREADY_RUNNING, nil)
	case errors.Is(err, thumbnail.ErrPostNotFound):
		return rpcserver.NewAppError(connect.CodeNotFound, "post not found", postpilotv1.FailureReason_POST_NOT_FOUND, nil)
	case errors.Is(err, thumbnail.ErrPostLocked):
		return rpcserver.NewAppError(connect.CodeFailedPrecondition, "a published post cannot be changed", postpilotv1.FailureReason_POST_PUBLISHED_LOCKED, nil)
	case errors.Is(err, thumbnail.ErrRunNotReady):
		return rpcserver.NewAppError(connect.CodeFailedPrecondition, "the thumbnail run has no result", postpilotv1.FailureReason_JOB_NOT_FOUND, nil)
	case errors.As(err, &tooLong):
		return rpcserver.NewAppError(connect.CodeInvalidArgument, "thumbnail field is too long", postpilotv1.FailureReason_THUMBNAIL_FIELD_TOO_LONG, map[string]string{
			"field": tooLong.Field, "max": strconv.Itoa(tooLong.Max), "actual": strconv.Itoa(tooLong.Chars),
		})
	case errors.Is(err, thumbnail.ErrNameRequired):
		return rpcserver.NewAppError(connect.CodeInvalidArgument, "thumbnail template name is required", postpilotv1.FailureReason_THUMBNAIL_TEMPLATE_NAME_REQUIRED, nil)
	case errors.Is(err, thumbnail.ErrRequestRequired):
		return rpcserver.NewAppError(connect.CodeInvalidArgument, "thumbnail request is required", postpilotv1.FailureReason_THUMBNAIL_REQUEST_REQUIRED, nil)
	case errors.Is(err, thumbnail.ErrWordsInvalid):
		return rpcserver.NewAppError(connect.CodeInvalidArgument, "thumbnail word choice is invalid", postpilotv1.FailureReason_THUMBNAIL_WORDS_INVALID, nil)
	case errors.Is(err, thumbnail.ErrNameTaken):
		return rpcserver.NewAppError(connect.CodeAlreadyExists, "thumbnail template name already exists", postpilotv1.FailureReason_THUMBNAIL_TEMPLATE_NAME_TAKEN, nil)
	case errors.Is(err, thumbnail.ErrPhotoNotFound):
		return rpcserver.NewAppError(connect.CodeNotFound, "upload not found", postpilotv1.FailureReason_UPLOAD_NOT_FOUND, nil)
	case errors.Is(err, thumbnail.ErrPhotoInvalid):
		return rpcserver.NewAppError(connect.CodeInvalidArgument, "invalid uploaded image", postpilotv1.FailureReason_UPLOAD_INVALID, nil)
	case errors.Is(err, thumbnail.ErrPhotoNotLanded):
		return rpcserver.NewAppError(connect.CodeFailedPrecondition, "the uploaded object is not in storage", postpilotv1.FailureReason_UPLOAD_OBJECT_MISSING, nil)
	case errors.Is(err, thumbnail.ErrNotFound):
		return rpcserver.NewAppError(connect.CodeNotFound, "thumbnail template not found", postpilotv1.FailureReason_THUMBNAIL_TEMPLATE_NOT_FOUND, nil)
	default:
		return rpcserver.InternalFailure(op, err)
	}
}
