package rpc

import (
	"context"

	"connectrpc.com/connect"

	authactor "github.com/postpilot/backend/internal/auth/rpc/actor"
	postpilotv1 "github.com/postpilot/backend/internal/gen/postpilot/v1"
	"github.com/postpilot/backend/internal/thumbnail"
)

func (h *Handler) EstimateThumbnailRun(ctx context.Context, _ *connect.Request[postpilotv1.EstimateThumbnailRunRequest]) (*connect.Response[postpilotv1.EstimateThumbnailRunResponse], error) {
	userID, err := authactor.ActingUser(ctx)
	if err != nil {
		return nil, err
	}
	estimate, err := h.runs.Estimate(ctx, userID)
	if err != nil {
		return nil, toConnectError("estimate thumbnail run", err)
	}
	return connect.NewResponse(&postpilotv1.EstimateThumbnailRunResponse{
		Available: estimate.Available, Free: estimate.Free, Credits: int32(estimate.Credits), Model: estimate.Model,
	}), nil
}

func (h *Handler) StartThumbnailRun(ctx context.Context, req *connect.Request[postpilotv1.StartThumbnailRunRequest]) (*connect.Response[postpilotv1.StartThumbnailRunResponse], error) {
	userID, err := authactor.ActingUser(ctx)
	if err != nil {
		return nil, err
	}
	words, err := fromProtoWords(req.Msg.GetWords())
	if err != nil {
		return nil, toConnectError("start thumbnail run", err)
	}
	id, err := h.runs.Start(ctx, userID, thumbnail.RunStart{
		PostSlug: req.Msg.GetPostSlug(), PostImageID: req.Msg.GetPostImageId(), PhotoID: req.Msg.GetThumbnailPhotoId(),
		TemplateID: req.Msg.GetTemplateId(), Request: req.Msg.GetRequest(), ListingID: req.Msg.GetListingId(), Words: words, CustomWords: req.Msg.GetCustomWords(),
		ReviseRunID: req.Msg.GetReviseRunId(), Revision: req.Msg.GetRevision(),
	})
	if err != nil {
		return nil, toConnectError("start thumbnail run", err)
	}
	return connect.NewResponse(&postpilotv1.StartThumbnailRunResponse{RunId: id}), nil
}

func (h *Handler) GetThumbnailRun(ctx context.Context, req *connect.Request[postpilotv1.GetThumbnailRunRequest]) (*connect.Response[postpilotv1.GetThumbnailRunResponse], error) {
	userID, err := authactor.ActingUser(ctx)
	if err != nil {
		return nil, err
	}
	view, err := h.runs.View(ctx, userID, req.Msg.GetRunId())
	if err != nil {
		return nil, toConnectError("get thumbnail run", err)
	}
	response := &postpilotv1.GetThumbnailRunResponse{RunId: req.Msg.GetRunId(), ResultUrl: view.URL, EdgePx: thumbnail.ResultEdgePx, SettlementPending: view.SettlementPending}
	if receipt := view.Settlement; receipt != nil {
		response.Settlement = &postpilotv1.ThumbnailRunSettlement{MaxCredits: int32(receipt.MaxCredits), UsedCredits: int32(receipt.UsedCredits), ReturnedCredits: int32(receipt.ReturnedCredits)}
	}
	return connect.NewResponse(response), nil
}

func (h *Handler) CancelThumbnailRun(ctx context.Context, req *connect.Request[postpilotv1.CancelThumbnailRunRequest]) (*connect.Response[postpilotv1.CancelThumbnailRunResponse], error) {
	userID, err := authactor.ActingUser(ctx)
	if err != nil {
		return nil, err
	}
	if err := h.runs.Cancel(ctx, userID, req.Msg.GetRunId()); err != nil {
		return nil, toConnectError("cancel thumbnail run", err)
	}
	return connect.NewResponse(&postpilotv1.CancelThumbnailRunResponse{}), nil
}

func (h *Handler) AddThumbnailExample(ctx context.Context, req *connect.Request[postpilotv1.AddThumbnailExampleRequest]) (*connect.Response[postpilotv1.AddThumbnailExampleResponse], error) {
	userID, err := authactor.ActingUser(ctx)
	if err != nil {
		return nil, err
	}
	t, err := h.runs.AddExample(ctx, userID, req.Msg.GetRunId(), req.Msg.GetTemplateId())
	if err != nil {
		return nil, toConnectError("add thumbnail example", err)
	}
	view, err := h.toProto(ctx, t)
	if err != nil {
		return nil, toConnectError("add thumbnail example", err)
	}
	return connect.NewResponse(&postpilotv1.AddThumbnailExampleResponse{Template: view}), nil
}
