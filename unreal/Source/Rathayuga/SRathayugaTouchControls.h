// The on-screen buttons for phones and tablets (doc 17, "Input"): RUN (toggle), USE, AIM (hold), SHOOT, at the
// bottom right. Moving and looking use the engine's virtual sticks (DefaultTouchInterface in DefaultInput.ini).
// Plain Slate, so no widget asset is needed and the layout is code-reviewed like the rest.
#pragma once

#include "CoreMinimal.h"
#include "Widgets/SCompoundWidget.h"

class APlayerController;
class ARathayugaCharacter;

class RATHAYUGA_API SRathayugaTouchControls : public SCompoundWidget
{
public:
	SLATE_BEGIN_ARGS(SRathayugaTouchControls) {}
		SLATE_ARGUMENT(TWeakObjectPtr<APlayerController>, OwnerController)
	SLATE_END_ARGS()

	void Construct(const FArguments& InArgs);

private:
	TWeakObjectPtr<APlayerController> OwnerController;

	ARathayugaCharacter* GetHero() const;
	TSharedRef<SWidget> MakeButton(const FText& Label, FSimpleDelegate OnDown, FSimpleDelegate OnUp);
};
