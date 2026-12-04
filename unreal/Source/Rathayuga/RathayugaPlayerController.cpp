// The player's controller: see RathayugaPlayerController.h.
#include "RathayugaPlayerController.h"
#include "Rathayuga.h"
#include "SRathayugaTouchControls.h"
#include "Engine/GameViewportClient.h"
#include "Engine/World.h"

ARathayugaPlayerController::ARathayugaPlayerController()
{
	bShowMouseCursor = false;
}

void ARathayugaPlayerController::BeginPlay()
{
	Super::BeginPlay();
	if (!IsLocalController())
	{
		return;
	}
	SetInputMode(FInputModeGameOnly());
	if (RathayugaPlatform::WantsTouchControls())
	{
		// The engine shows its virtual sticks (move, look) by itself where the device has a touch screen
		// (or with bAlwaysShowTouchInterface in DefaultInput.ini); these are the buttons next to them.
		ShowTouchControls();
	}
}

void ARathayugaPlayerController::EndPlay(const EEndPlayReason::Type EndPlayReason)
{
	HideTouchControls();
	Super::EndPlay(EndPlayReason);
}

void ARathayugaPlayerController::ShowTouchControls()
{
	UWorld* World = GetWorld();
	UGameViewportClient* Viewport = World != nullptr ? World->GetGameViewport() : nullptr;
	if (Viewport == nullptr || TouchWidget.IsValid())
	{
		return;
	}
	TouchWidget = SNew(SRathayugaTouchControls).OwnerController(this);
	Viewport->AddViewportWidgetContent(TouchWidget.ToSharedRef(), 10);
	UE_LOG(LogRathayuga, Display, TEXT("Touch controls shown"));
}

void ARathayugaPlayerController::HideTouchControls()
{
	if (!TouchWidget.IsValid())
	{
		return;
	}
	UWorld* World = GetWorld();
	if (UGameViewportClient* Viewport = World != nullptr ? World->GetGameViewport() : nullptr)
	{
		Viewport->RemoveViewportWidgetContent(TouchWidget.ToSharedRef());
	}
	TouchWidget.Reset();
}
