// The player's input actions and their keys, made in C++ so they are reviewed, diffed and tested like code
// (doc 17, "Input"). Keyboard + mouse, gamepad (Xbox / PlayStation names in the comments) and touch:
//
//   action      keyboard / mouse          gamepad                       touch
//   Move        W A S D                   left stick                    left virtual stick (DefaultTouchInterface)
//   Look        mouse                     right stick                   right virtual stick
//   Run         Left Shift (hold),        left stick click (toggle),    RUN button (toggle)
//               Caps Lock (toggle)        LB / L1 (hold)
//   Interact    E                         X / Square                    USE button
//   Aim         right mouse (hold)        left trigger (hold)           AIM button (hold)
//   Shoot       left mouse                right trigger                 SHOOT button
//   Jump        Space                     A / Cross                     -
//
// The touch buttons (SRathayugaTouchControls) call the character directly; the virtual sticks of the engine's
// DefaultVirtualJoysticks send the gamepad stick keys, so the gamepad mappings serve them too.
#pragma once

#include "CoreMinimal.h"
#include "RathayugaInput.generated.h"

class UInputAction;
class UInputMappingContext;

USTRUCT()
struct RATHAYUGA_API FRathayugaInputSet
{
	GENERATED_BODY()

	UPROPERTY(Transient)
	TObjectPtr<UInputMappingContext> Context;

	/** Axis2D: X = right, Y = forward. */
	UPROPERTY(Transient)
	TObjectPtr<UInputAction> Move;

	/** Axis2D: X = yaw right, Y = pitch up. */
	UPROPERTY(Transient)
	TObjectPtr<UInputAction> Look;

	/** Held run (keyboard). */
	UPROPERTY(Transient)
	TObjectPtr<UInputAction> Run;

	/** Run on / off (stick click, Caps Lock). */
	UPROPERTY(Transient)
	TObjectPtr<UInputAction> RunToggle;

	UPROPERTY(Transient)
	TObjectPtr<UInputAction> Interact;

	UPROPERTY(Transient)
	TObjectPtr<UInputAction> Aim;

	UPROPERTY(Transient)
	TObjectPtr<UInputAction> Shoot;

	UPROPERTY(Transient)
	TObjectPtr<UInputAction> Jump;

	bool IsValid() const;
	/** Every action, in the order of the table above. */
	TArray<UInputAction*> AllActions() const;
};

namespace RathayugaInput
{
	/** Mouse: degrees per mouse count. Gamepad: degrees per second at full stick (yaw, pitch). */
	constexpr float MouseDegreesPerCount = 0.25f;
	constexpr float StickYawDegPerS = 150.f;
	constexpr float StickPitchDegPerS = 100.f;
	constexpr float StickDeadZone = 0.2f;

	/** Makes the actions and the mapping context (owned by Outer). */
	RATHAYUGA_API FRathayugaInputSet BuildInputSet(UObject* Outer);
}
