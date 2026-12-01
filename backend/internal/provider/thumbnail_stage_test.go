package provider_test

import (
	"context"
	"errors"
	"testing"

	"github.com/postpilot/backend/internal/llm"
	"github.com/postpilot/backend/internal/plan"
	"github.com/postpilot/backend/internal/provider"
)

// MODEL-14 / THUMB-9: the thumbnail stage lists only classified registrations the catalog put
// on it, keeps a locked grade listed with its required plan, saves and reads like any other
// stage, publishes its figure, and is never filled by first-use initialization (MODEL-87).
func TestThumbnailStageListsSavesAndPublishesLikeTheOthers(t *testing.T) {
	editor := llm.ModelRef{ProviderID: "openrouter", ModelID: "image-editor"}
	unclassified := llm.ModelRef{ProviderID: "openrouter", ModelID: "image-unclassified"}
	catalog := fakeCatalog{
		editor:       {Ref: editor, Vision: true, ImageOutput: true, Stages: []string{llm.StageNameThumbnail}, Levels: map[string]string{llm.StageNameThumbnail: "value"}, InputUSDPerMillion: "1", OutputUSDPerMillion: "30"},
		unclassified: {Ref: unclassified, Vision: true, ImageOutput: true, Stages: []string{llm.StageNameThumbnail}},
	}

	locked := provider.NewService(&fakeStore{rows: map[string]provider.Selection{}}, catalog, tierCredits{tier: plan.Free}).WithModelGrades().WithPostFigures(&recordingFigures{})
	models, err := locked.ListModels(context.Background(), "alice")
	if err != nil {
		t.Fatal(err)
	}
	if len(models) != 1 || models[0].Info.Ref != editor || len(models[0].Access) != 1 {
		t.Fatalf("listed = %+v, want the classified editor alone", models)
	}
	if access := models[0].Access[0]; access.Stage != provider.StageThumbnail || access.Entitled || access.RequiredPlan != plan.Light {
		t.Fatalf("locked access = %+v, want the thumbnail stage locked behind light", access)
	}
	if got := models[0].PostCredits; len(got) != 1 || got[0].Stage != provider.StageThumbnail || got[0].Figure.Credits != 17 {
		t.Fatalf("figures = %+v, want the thumbnail figure", got)
	}
	var refusal *provider.ModelAccessError
	if _, err := locked.SaveSelection(context.Background(), "alice", provider.StageThumbnail, editor); !errors.As(err, &refusal) || refusal.Required != plan.Light {
		t.Fatalf("locked save = %v, want the light plan required", err)
	}

	store := &fakeStore{rows: map[string]provider.Selection{}}
	svc := provider.NewService(store, catalog, tierCredits{tier: plan.Light}).WithModelGrades()
	if _, err := svc.SaveSelection(context.Background(), "alice", provider.StageThumbnail, unclassified); err == nil {
		t.Fatal("an unclassified registration was saved")
	}
	if _, err := svc.SaveSelection(context.Background(), "alice", provider.StageWrite, editor); err == nil {
		t.Fatal("the image editor was saved for a stage it does not serve")
	}
	if _, err := svc.SaveSelection(context.Background(), "alice", provider.StageThumbnail, editor); err != nil {
		t.Fatal(err)
	}
	saved, err := svc.GetSelections(context.Background(), "alice")
	if err != nil || len(saved) != 1 || saved[0].Stage != provider.StageThumbnail || saved[0].Ref != editor || saved[0].Missing || saved[0].UnavailableReason != "" {
		t.Fatalf("read back = %+v err=%v", saved, err)
	}
	if _, ok := provider.ParseStage("thumbnail"); ok != nil {
		t.Fatalf("thumbnail does not parse: %v", ok)
	}
	for _, stage := range provider.DefaultStages {
		if stage == provider.StageThumbnail {
			t.Fatal("first-use initialization would fill the thumbnail stage")
		}
	}
}
