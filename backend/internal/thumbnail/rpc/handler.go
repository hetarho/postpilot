// Package rpc is the thumbnail context's authenticated Connect edge.
package rpc

import (
	"context"
	"errors"
	"strconv"

	"connectrpc.com/connect"

	authactor "github.com/postpilot/backend/internal/auth/rpc/actor"
	postpilotv1 "github.com/postpilot/backend/internal/gen/postpilot/v1"
	"github.com/postpilot/backend/internal/platform/rpcserver"
	"github.com/postpilot/backend/internal/thumbnail"
)

const timeLayout = "2006-01-02T15:04:05.000000000Z07:00"

type Handler struct{ service *thumbnail.Service }

func NewHandler(service *thumbnail.Service) *Handler { return &Handler{service: service} }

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
		Examples: examples, UpdatedAt: t.UpdatedAt.UTC().Format(timeLayout),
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
	var tooLong *thumbnail.FieldTooLongError
	switch {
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
	case errors.Is(err, thumbnail.ErrNotFound):
		return rpcserver.NewAppError(connect.CodeNotFound, "thumbnail template not found", postpilotv1.FailureReason_THUMBNAIL_TEMPLATE_NOT_FOUND, nil)
	default:
		return rpcserver.InternalFailure(op, err)
	}
}
