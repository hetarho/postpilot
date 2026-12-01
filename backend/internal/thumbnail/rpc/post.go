package rpc

import (
	"context"
	"errors"

	"connectrpc.com/connect"

	authactor "github.com/postpilot/backend/internal/auth/rpc/actor"
	postpilotv1 "github.com/postpilot/backend/internal/gen/postpilot/v1"
	"github.com/postpilot/backend/internal/thumbnail"
)

func (h *Handler) SetPostThumbnail(ctx context.Context, req *connect.Request[postpilotv1.SetPostThumbnailRequest]) (*connect.Response[postpilotv1.SetPostThumbnailResponse], error) {
	userID, err := authactor.ActingUser(ctx)
	if err != nil {
		return nil, err
	}
	set, err := h.posts.Set(ctx, userID, req.Msg.GetPostSlug(), req.Msg.GetRunId())
	if err != nil {
		return nil, toConnectError("set post thumbnail", err)
	}
	view, err := h.postThumbnailToProto(ctx, set)
	if err != nil {
		return nil, toConnectError("set post thumbnail", err)
	}
	return connect.NewResponse(&postpilotv1.SetPostThumbnailResponse{Thumbnail: view}), nil
}

// GetPostThumbnail answers a post with no confirmed image with no thumbnail: that is the
// ordinary state of ⑤'s area, not a failure.
func (h *Handler) GetPostThumbnail(ctx context.Context, req *connect.Request[postpilotv1.GetPostThumbnailRequest]) (*connect.Response[postpilotv1.GetPostThumbnailResponse], error) {
	userID, err := authactor.ActingUser(ctx)
	if err != nil {
		return nil, err
	}
	found, err := h.posts.Get(ctx, userID, req.Msg.GetPostSlug())
	if errors.Is(err, thumbnail.ErrPostThumbnailNotFound) {
		return connect.NewResponse(&postpilotv1.GetPostThumbnailResponse{}), nil
	}
	if err != nil {
		return nil, toConnectError("get post thumbnail", err)
	}
	view, err := h.postThumbnailToProto(ctx, found)
	if err != nil {
		return nil, toConnectError("get post thumbnail", err)
	}
	return connect.NewResponse(&postpilotv1.GetPostThumbnailResponse{Thumbnail: view}), nil
}

func (h *Handler) ClearPostThumbnail(ctx context.Context, req *connect.Request[postpilotv1.ClearPostThumbnailRequest]) (*connect.Response[postpilotv1.ClearPostThumbnailResponse], error) {
	userID, err := authactor.ActingUser(ctx)
	if err != nil {
		return nil, err
	}
	if err := h.posts.Clear(ctx, userID, req.Msg.GetPostSlug()); err != nil {
		return nil, toConnectError("clear post thumbnail", err)
	}
	return connect.NewResponse(&postpilotv1.ClearPostThumbnailResponse{}), nil
}

// postThumbnailToProto signs the image key into a short-lived view URL; the key never crosses
// the wire. The template is named only while it still exists.
func (h *Handler) postThumbnailToProto(ctx context.Context, found thumbnail.PostThumbnail) (*postpilotv1.PostThumbnail, error) {
	url, err := h.posts.ViewURL(ctx, found.ImageKey)
	if err != nil {
		return nil, err
	}
	out := &postpilotv1.PostThumbnail{
		PostSlug: found.PostSlug, ViewUrl: url, EdgePx: thumbnail.ResultEdgePx, Words: found.Words,
		ConfirmedAt: formatTime(found.ConfirmedAt),
	}
	if found.Template != nil {
		out.TemplateId, out.TemplateName = found.Template.ID, found.Template.Name
	}
	return out, nil
}
