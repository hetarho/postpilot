package rpc

import (
	"errors"
	"testing"
	"time"

	"connectrpc.com/connect"

	postpilotv1 "github.com/postpilot/backend/internal/gen/postpilot/v1"
	"github.com/postpilot/backend/internal/market"
)

// Every refusal has a stable code and reason, and an unknown listing reads as NotFound.
func TestConnectCodesAndStableReasons(t *testing.T) {
	for name, tc := range map[string]struct {
		err    error
		code   connect.Code
		reason string
	}{
		"listing":  {market.ErrNotFound, connect.CodeNotFound, "MARKET_LISTING_NOT_FOUND"},
		"source":   {market.ErrSourceNotFound, connect.CodeNotFound, "MARKET_SOURCE_NOT_FOUND"},
		"invalid":  {&market.InvalidError{Field: market.FieldCategory}, connect.CodeInvalidArgument, "MARKET_SHARE_INVALID"},
		"limit":    {market.ErrLimitReached, connect.CodeFailedPrecondition, "TEMPLATE_LIMIT_REACHED"},
		"parse":    {&market.ParseError{Line: 2, Reason: "unknown_tag", Area: "body"}, connect.CodeInvalidArgument, "TEMPLATE_PARSE_FAILED"},
		"too long": {&market.FieldTooLongError{Field: "body", Chars: 4001, Max: 4000}, connect.CodeInvalidArgument, "TEMPLATE_FIELD_TOO_LONG"},
	} {
		t.Run(name, func(t *testing.T) {
			mapped := toConnectError("op", tc.err)
			if connect.CodeOf(mapped) != tc.code {
				t.Fatalf("code = %v, want %v", connect.CodeOf(mapped), tc.code)
			}
			var ce *connect.Error
			if !errors.As(mapped, &ce) || len(ce.Details()) != 1 {
				t.Fatalf("want one typed detail, got %v", mapped)
			}
			value, err := ce.Details()[0].Value()
			if err != nil {
				t.Fatal(err)
			}
			if got := value.(*postpilotv1.AppErrorDetail).GetReason(); got != tc.reason {
				t.Fatalf("reason = %q, want %q", got, tc.reason)
			}
		})
	}
}

// The mirrors of the proto enums have no fallback: every value round-trips and unspecified
// is refused (ARCH-3).
func TestEnumMirrorsAreTotalAndRefuseTheUnspecified(t *testing.T) {
	for value, name := range postpilotv1.MarketKind_name {
		k := postpilotv1.MarketKind(value)
		got, ok := fromProtoKind(k)
		if k == postpilotv1.MarketKind_MARKET_KIND_UNSPECIFIED {
			if ok {
				t.Errorf("%s accepted as %q", name, got)
			}
			continue
		}
		if !ok || !got.Valid() || toProtoKind(got) != k {
			t.Errorf("%s did not round-trip: %q", name, got)
		}
	}
	for value, name := range postpilotv1.MarketCategory_name {
		c := postpilotv1.MarketCategory(value)
		got, ok := fromProtoCategory(c)
		if c == postpilotv1.MarketCategory_MARKET_CATEGORY_UNSPECIFIED {
			if ok {
				t.Errorf("%s accepted as %q", name, got)
			}
			continue
		}
		if !ok || !got.Valid() || toProtoCategory(got) != c {
			t.Errorf("%s did not round-trip: %q", name, got)
		}
	}
	for value, name := range postpilotv1.ThumbnailWords_name {
		w := postpilotv1.ThumbnailWords(value)
		if w == postpilotv1.ThumbnailWords_THUMBNAIL_WORDS_UNSPECIFIED {
			continue
		}
		found := false
		for _, wire := range words {
			found = found || wire == w
		}
		if !found {
			t.Errorf("%s has no stored word choice", name)
		}
	}
}

// A listing's message carries the handle number and never an account field (MARKET-10).
func TestListingMessageCarriesTheHandleOnly(t *testing.T) {
	h := &Handler{}
	msg, err := h.toProto(t.Context(), market.Listing{ID: "l1", Kind: market.KindStructure, Category: market.CategoryFood, HandleNumber: 7, ImportCount: 2, SharedAt: time.Unix(0, 0)})
	if err != nil {
		t.Fatal(err)
	}
	if msg.GetHandleNumber() != 7 || msg.GetImportCount() != 2 || msg.GetSharedAt() == "" {
		t.Fatalf("message %+v", msg)
	}
	fields := msg.ProtoReflect().Descriptor().Fields()
	for i := 0; i < fields.Len(); i++ {
		switch name := string(fields.Get(i).Name()); name {
		case "email", "login", "login_name", "user_id", "blog_url", "blog_address", "plan":
			t.Errorf("MarketListing names %q", name)
		}
	}
}
