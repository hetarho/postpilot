package main

import (
	"testing"

	"github.com/postpilot/backend/internal/job"
)

// QUOTA-14: the queue's image declaration reaches the ledger's planned call.
func TestPlannedCallsCarryImageDeclaration(t *testing.T) {
	calls := plannedCalls([]job.PlannedCall{
		{Ref: "openrouter/a", Count: 1},
		{Ref: "openrouter/a", Count: 1, ImageCall: true, InputImages: 2},
	})
	if calls[0].Image != nil {
		t.Errorf("text call carries %+v", calls[0].Image)
	}
	if calls[1].Image == nil || calls[1].Image.InputImages != 2 {
		t.Errorf("image call = %+v, want 2 input images", calls[1].Image)
	}
}
