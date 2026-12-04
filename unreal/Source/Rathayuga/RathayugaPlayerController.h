// The player's controller: shows the on-screen buttons on phones (or with -RathayugaTouch on a PC) and keeps the
// mouse captured on PC. The virtual sticks come from the engine (DefaultTouchInterface, DefaultInput.ini).
#pragma once

#include "CoreMinimal.h"
#include "GameFramework/PlayerController.h"
#include "RathayugaPlayerController.generated.h"

class SWidget;

UCLASS()
class RATHAYUGA_API ARathayugaPlayerController : public APlayerController
{
	GENERATED_BODY()

public:
	ARathayugaPlayerController();

	UFUNCTION(BlueprintPure, Category = "Rathayuga|Input")
	bool AreTouchControlsShown() const { return TouchWidget.IsValid(); }

protected:
	virtual void BeginPlay() override;
	virtual void EndPlay(const EEndPlayReason::Type EndPlayReason) override;

private:
	TSharedPtr<SWidget> TouchWidget;

	void ShowTouchControls();
	void HideTouchControls();
};
