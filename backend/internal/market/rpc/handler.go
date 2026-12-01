// Package rpc is the market context's authenticated Connect edge.
package rpc

import (
	"context"
	"errors"
	"strconv"

	"connectrpc.com/connect"

	authactor "github.com/postpilot/backend/internal/auth/rpc/actor"
	postpilotv1 "github.com/postpilot/backend/internal/gen/postpilot/v1"
	"github.com/postpilot/backend/internal/market"
	"github.com/postpilot/backend/internal/platform/rpcserver"
)

const timeLayout = "2006-01-02T15:04:05.000000000Z07:00"

type Handler struct{ service *market.Service }

func NewHandler(service *market.Service) *Handler { return &Handler{service: service} }

func (h *Handler) ShareListing(ctx context.Context, req *connect.Request[postpilotv1.ShareListingRequest]) (*connect.Response[postpilotv1.ShareListingResponse], error) {
	userID, err := authactor.ActingUser(ctx)
	if err != nil {
		return nil, err
	}
	kind, ok := fromProtoKind(req.Msg.GetKind())
	if !ok {
		return nil, toConnectError("share listing", &market.InvalidError{Field: market.FieldKind})
	}
	category, ok := fromProtoCategory(req.Msg.GetCategory())
	if !ok {
		return nil, toConnectError("share listing", &market.InvalidError{Field: market.FieldCategory})
	}
	listing, err := h.service.ShareListing(ctx, userID, market.Share{
		Kind: kind, SourceID: req.Msg.GetSourceId(), Category: category,
		Body: req.Msg.GetBody(), TitleArea: req.Msg.GetTitleArea(), KeptExampleIDs: req.Msg.GetKeptExampleIds(),
	})
	if err != nil {
		return nil, toConnectError("share listing", err)
	}
	view, err := h.toProto(ctx, listing)
	if err != nil {
		return nil, toConnectError("share listing", err)
	}
	return connect.NewResponse(&postpilotv1.ShareListingResponse{Listing: view}), nil
}

func (h *Handler) ListListings(ctx context.Context, req *connect.Request[postpilotv1.ListListingsRequest]) (*connect.Response[postpilotv1.ListListingsResponse], error) {
	userID, err := authactor.ActingUser(ctx)
	if err != nil {
		return nil, err
	}
	// UNSPECIFIED is "every kind" and "every category" here, unlike on a share.
	var filter market.Filter
	if k := req.Msg.GetKind(); k != postpilotv1.MarketKind_MARKET_KIND_UNSPECIFIED {
		kind, ok := fromProtoKind(k)
		if !ok {
			return nil, toConnectError("list listings", &market.InvalidError{Field: market.FieldKind})
		}
		filter.Kind = kind
	}
	if c := req.Msg.GetCategory(); c != postpilotv1.MarketCategory_MARKET_CATEGORY_UNSPECIFIED {
		category, ok := fromProtoCategory(c)
		if !ok {
			return nil, toConnectError("list listings", &market.InvalidError{Field: market.FieldCategory})
		}
		filter.Category = category
	}
	filter.Query = req.Msg.GetQuery()
	filter.KeptOnly = req.Msg.GetKeptOnly()
	listings, err := h.service.ListListings(ctx, userID, filter)
	if err != nil {
		return nil, toConnectError("list listings", err)
	}
	out := make([]*postpilotv1.MarketListing, 0, len(listings))
	for _, l := range listings {
		view, err := h.toProto(ctx, l)
		if err != nil {
			return nil, toConnectError("list listings", err)
		}
		out = append(out, view)
	}
	return connect.NewResponse(&postpilotv1.ListListingsResponse{Listings: out}), nil
}

func (h *Handler) GetListing(ctx context.Context, req *connect.Request[postpilotv1.GetListingRequest]) (*connect.Response[postpilotv1.GetListingResponse], error) {
	userID, err := authactor.ActingUser(ctx)
	if err != nil {
		return nil, err
	}
	listing, err := h.service.GetListing(ctx, userID, req.Msg.GetId())
	if err != nil {
		return nil, toConnectError("get listing", err)
	}
	view, err := h.toProto(ctx, listing)
	if err != nil {
		return nil, toConnectError("get listing", err)
	}
	return connect.NewResponse(&postpilotv1.GetListingResponse{Listing: view}), nil
}

func (h *Handler) ImportListing(ctx context.Context, req *connect.Request[postpilotv1.ImportListingRequest]) (*connect.Response[postpilotv1.ImportListingResponse], error) {
	userID, err := authactor.ActingUser(ctx)
	if err != nil {
		return nil, err
	}
	imported, err := h.service.ImportListing(ctx, userID, req.Msg.GetListingId(), req.Msg.GetBlankTexts())
	if err != nil {
		return nil, toConnectError("import listing", err)
	}
	return connect.NewResponse(&postpilotv1.ImportListingResponse{Kind: toProtoKind(imported.Kind), ItemId: imported.ID, Name: imported.Name}), nil
}

func (h *Handler) KeepListing(ctx context.Context, req *connect.Request[postpilotv1.KeepListingRequest]) (*connect.Response[postpilotv1.KeepListingResponse], error) {
	return mark(ctx, "keep listing", &postpilotv1.KeepListingResponse{}, func(userID string) error {
		return h.service.KeepListing(ctx, userID, req.Msg.GetListingId(), true)
	})
}

func (h *Handler) UnkeepListing(ctx context.Context, req *connect.Request[postpilotv1.UnkeepListingRequest]) (*connect.Response[postpilotv1.UnkeepListingResponse], error) {
	return mark(ctx, "unkeep listing", &postpilotv1.UnkeepListingResponse{}, func(userID string) error {
		return h.service.KeepListing(ctx, userID, req.Msg.GetListingId(), false)
	})
}

func (h *Handler) HideListing(ctx context.Context, req *connect.Request[postpilotv1.HideListingRequest]) (*connect.Response[postpilotv1.HideListingResponse], error) {
	return mark(ctx, "hide listing", &postpilotv1.HideListingResponse{}, func(userID string) error {
		return h.service.HideListing(ctx, userID, req.Msg.GetListingId(), true)
	})
}

func (h *Handler) UnhideListing(ctx context.Context, req *connect.Request[postpilotv1.UnhideListingRequest]) (*connect.Response[postpilotv1.UnhideListingResponse], error) {
	return mark(ctx, "unhide listing", &postpilotv1.UnhideListingResponse{}, func(userID string) error {
		return h.service.HideListing(ctx, userID, req.Msg.GetListingId(), false)
	})
}

func (h *Handler) ReportListing(ctx context.Context, req *connect.Request[postpilotv1.ReportListingRequest]) (*connect.Response[postpilotv1.ReportListingResponse], error) {
	return mark(ctx, "report listing", &postpilotv1.ReportListingResponse{}, func(userID string) error {
		return h.service.ReportListing(ctx, userID, req.Msg.GetListingId(), req.Msg.GetReason())
	})
}

// mark runs one per-viewer mark for the session's user and answers with its empty response.
func mark[T any](ctx context.Context, op string, response *T, run func(userID string) error) (*connect.Response[T], error) {
	userID, err := authactor.ActingUser(ctx)
	if err != nil {
		return nil, err
	}
	if err := run(userID); err != nil {
		return nil, toConnectError(op, err)
	}
	return connect.NewResponse(response), nil
}

// toProto is the one place a listing becomes a message: each example's keys are signed into
// short-lived view URLs here, so a key never crosses the wire.
func (h *Handler) toProto(ctx context.Context, l market.Listing) (*postpilotv1.MarketListing, error) {
	examples := make([]*postpilotv1.MarketExample, 0, len(l.Examples))
	for _, e := range l.Examples {
		before, err := h.service.ViewURL(ctx, e.BeforeKey)
		if err != nil {
			return nil, err
		}
		after, err := h.service.ViewURL(ctx, e.AfterKey)
		if err != nil {
			return nil, err
		}
		examples = append(examples, &postpilotv1.MarketExample{BeforeUrl: before, AfterUrl: after, Words: e.Words})
	}
	return &postpilotv1.MarketListing{
		Id: l.ID, Kind: toProtoKind(l.Kind), Name: l.Name, Category: toProtoCategory(l.Category),
		HandleNumber: int32(l.HandleNumber), ImportCount: int32(l.ImportCount), SharedAt: l.SharedAt.UTC().Format(timeLayout), Kept: l.Kept,
		Body: l.Body, TitleArea: l.TitleArea,
		Request: l.Request, Words: toProtoWords(l.Words), CustomWords: l.CustomWords, Examples: examples,
	}, nil
}

var kinds = map[market.Kind]postpilotv1.MarketKind{
	market.KindStructure: postpilotv1.MarketKind_MARKET_KIND_STRUCTURE,
	market.KindThumbnail: postpilotv1.MarketKind_MARKET_KIND_THUMBNAIL,
}

var categories = map[market.Category]postpilotv1.MarketCategory{
	market.CategoryFood:   postpilotv1.MarketCategory_MARKET_CATEGORY_FOOD,
	market.CategoryCafe:   postpilotv1.MarketCategory_MARKET_CATEGORY_CAFE,
	market.CategoryStay:   postpilotv1.MarketCategory_MARKET_CATEGORY_STAY,
	market.CategoryBeauty: postpilotv1.MarketCategory_MARKET_CATEGORY_BEAUTY,
	market.CategoryLife:   postpilotv1.MarketCategory_MARKET_CATEGORY_LIFE,
}

// The stored word choice is the thumbnail context's own string; the listing copies it as is.
var words = map[string]postpilotv1.ThumbnailWords{
	"title":  postpilotv1.ThumbnailWords_THUMBNAIL_WORDS_TITLE,
	"custom": postpilotv1.ThumbnailWords_THUMBNAIL_WORDS_CUSTOM,
	"none":   postpilotv1.ThumbnailWords_THUMBNAIL_WORDS_NONE,
}

func toProtoKind(k market.Kind) postpilotv1.MarketKind { return kinds[k] }

func toProtoCategory(c market.Category) postpilotv1.MarketCategory { return categories[c] }

// toProtoWords leaves a 글 구조 listing, which has no word choice, UNSPECIFIED.
func toProtoWords(w string) postpilotv1.ThumbnailWords { return words[w] }

// fromProtoKind and fromProtoCategory have no fallback: an unknown value is refused, never
// mapped to a default (ARCH-3).
func fromProtoKind(k postpilotv1.MarketKind) (market.Kind, bool) {
	for domain, wire := range kinds {
		if wire == k {
			return domain, true
		}
	}
	return "", false
}

func fromProtoCategory(c postpilotv1.MarketCategory) (market.Category, bool) {
	for domain, wire := range categories {
		if wire == c {
			return domain, true
		}
	}
	return "", false
}

func toConnectError(op string, err error) error {
	var invalid *market.InvalidError
	var parseErr *market.ParseError
	var tooLong *market.FieldTooLongError
	switch {
	case errors.As(err, &invalid):
		return rpcserver.NewAppError(connect.CodeInvalidArgument, "market share is invalid", postpilotv1.FailureReason_MARKET_SHARE_INVALID, map[string]string{"field": invalid.Field})
	case errors.As(err, &parseErr):
		params := map[string]string{"line": strconv.Itoa(parseErr.Line), "reason": parseErr.Reason, "area": parseErr.Area}
		return rpcserver.NewAppError(connect.CodeInvalidArgument, "shared structure does not parse", postpilotv1.FailureReason_TEMPLATE_PARSE_FAILED, params)
	case errors.As(err, &tooLong):
		return rpcserver.NewAppError(connect.CodeInvalidArgument, "shared structure field is too long", postpilotv1.FailureReason_TEMPLATE_FIELD_TOO_LONG, map[string]string{
			"field": tooLong.Field, "max": strconv.Itoa(tooLong.Max), "actual": strconv.Itoa(tooLong.Chars),
		})
	case errors.Is(err, market.ErrLimitReached):
		return rpcserver.NewAppError(connect.CodeFailedPrecondition, "template limit reached", postpilotv1.FailureReason_TEMPLATE_LIMIT_REACHED, nil)
	case errors.Is(err, market.ErrSourceNotFound):
		return rpcserver.NewAppError(connect.CodeNotFound, "share source not found", postpilotv1.FailureReason_MARKET_SOURCE_NOT_FOUND, nil)
	case errors.Is(err, market.ErrNotFound):
		return rpcserver.NewAppError(connect.CodeNotFound, "market listing not found", postpilotv1.FailureReason_MARKET_LISTING_NOT_FOUND, nil)
	default:
		return rpcserver.InternalFailure(op, err)
	}
}
