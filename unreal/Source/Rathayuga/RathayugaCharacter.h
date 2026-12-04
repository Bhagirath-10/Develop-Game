// The hero on foot (doc 17, "Character"): third person, over the right shoulder, like preview/src/main.js.
//
//  - Walk 5 km/h, run 15 km/h (preview/build_assets.py speeds: walk 1.39 m/s, run 4.17 m/s), turning towards the
//    direction of travel.
//  - Camera: a spring arm 4.2 m behind a pivot 1.55 m above the feet, 0.5 m to the right; it follows with a spring
//    (camera lag 9 = the preview's spring omega), pulls in when a wall is between pivot and camera, and widens the
//    field of view (+8 deg) and the arm (+8 %) as the hero runs. Aiming brings the camera close over the shoulder
//    (2.2 m, 70 deg) and turns the hero with the camera.
//  - Look, Move, Run, Interact, Aim, Shoot, Jump come from RathayugaInput (keyboard + mouse, gamepad, touch).
//  - Look and clips come from the imported URathayugaHeroData (DA_Hero); the clip follows the speed, its play rate
//    is matched to the speed so the feet do not slide.
//  - The hero waits in the air (no gravity) until the ground under it has streamed in, then stands on it.
#pragma once

#include "CoreMinimal.h"
#include "GameFramework/Character.h"
#include "RathayugaInput.h"
#include "RathayugaCharacter.generated.h"

class USpringArmComponent;
class UCameraComponent;
class URathayugaHeroData;
struct FInputActionValue;

UCLASS(Config = Game)
class RATHAYUGA_API ARathayugaCharacter : public ACharacter
{
	GENERATED_BODY()

public:
	ARathayugaCharacter();

	// ---- tuning (metres, km/h, degrees: the units of the design docs)

	UPROPERTY(EditAnywhere, BlueprintReadOnly, Config, Category = "Rathayuga|Movement")
	float WalkSpeedKmh = 5.f;

	UPROPERTY(EditAnywhere, BlueprintReadOnly, Config, Category = "Rathayuga|Movement")
	float RunSpeedKmh = 15.f;

	UPROPERTY(EditAnywhere, BlueprintReadOnly, Category = "Rathayuga|Camera")
	float ArmLengthCm = 420.f;

	/** The arm grows by this share at full run (0.08 = 8 %). */
	UPROPERTY(EditAnywhere, BlueprintReadOnly, Category = "Rathayuga|Camera")
	float RunArmFactor = 0.08f;

	/** Horizontal field of view (Unreal measures FOV horizontally; 85 at 16:9 is the preview's 55 vertical). */
	UPROPERTY(EditAnywhere, BlueprintReadOnly, Config, Category = "Rathayuga|Camera")
	float BaseFovDeg = 85.f;

	UPROPERTY(EditAnywhere, BlueprintReadOnly, Category = "Rathayuga|Camera")
	float RunFovBonusDeg = 8.f;

	UPROPERTY(EditAnywhere, BlueprintReadOnly, Category = "Rathayuga|Camera")
	FVector ShoulderOffsetCm = FVector(0.0, 50.0, 0.0);

	UPROPERTY(EditAnywhere, BlueprintReadOnly, Category = "Rathayuga|Camera")
	float AimArmLengthCm = 220.f;

	UPROPERTY(EditAnywhere, BlueprintReadOnly, Category = "Rathayuga|Camera")
	float AimFovDeg = 70.f;

	UPROPERTY(EditAnywhere, BlueprintReadOnly, Category = "Rathayuga|Camera")
	FVector AimOffsetCm = FVector(0.0, 60.0, 20.0);

	UPROPERTY(EditAnywhere, BlueprintReadOnly, Category = "Rathayuga|Camera")
	float PitchMinDeg = -70.f;

	UPROPERTY(EditAnywhere, BlueprintReadOnly, Category = "Rathayuga|Camera")
	float PitchMaxDeg = 50.f;

	UPROPERTY(EditAnywhere, BlueprintReadOnly, Category = "Rathayuga|Combat")
	float ShootRangeM = 50.f;

	UPROPERTY(EditAnywhere, BlueprintReadOnly, Category = "Rathayuga|Interaction")
	float InteractRangeCm = 250.f;

	/** The imported hero (DA_Hero). Without it the hero is an invisible capsule (the game still runs). */
	UPROPERTY(EditAnywhere, BlueprintReadOnly, Category = "Rathayuga|Hero")
	TSoftObjectPtr<URathayugaHeroData> HeroDataAsset;

	// ---- actions (input and the touch buttons call these)

	UFUNCTION(BlueprintCallable, Category = "Rathayuga|Movement")
	void SetRunHeld(bool bHeld);

	UFUNCTION(BlueprintCallable, Category = "Rathayuga|Movement")
	void ToggleRun();

	UFUNCTION(BlueprintCallable, Category = "Rathayuga|Combat")
	void SetAiming(bool bAim);

	UFUNCTION(BlueprintCallable, Category = "Rathayuga|Combat")
	void Shoot();

	UFUNCTION(BlueprintCallable, Category = "Rathayuga|Interaction")
	void Interact();

	UFUNCTION(BlueprintPure, Category = "Rathayuga|Movement")
	bool IsRunning() const;

	UFUNCTION(BlueprintPure, Category = "Rathayuga|Combat")
	bool IsAiming() const { return bAiming; }

	/** False while the hero waits for the ground to stream in. */
	UFUNCTION(BlueprintPure, Category = "Rathayuga|Movement")
	bool IsPlacedOnGround() const { return bPlacedOnGround; }

	UFUNCTION(BlueprintPure, Category = "Rathayuga|Movement")
	float GetSpeedKmh() const;

	UFUNCTION(BlueprintPure, Category = "Rathayuga|Hero")
	FName GetCurrentClip() const { return CurrentClip; }

	UFUNCTION(BlueprintPure, Category = "Rathayuga|Hero")
	bool HasHeroMesh() const { return HeroData != nullptr; }

	/** After a shot: what the arrow line hit (effects and damage come with the combat port). */
	UFUNCTION(BlueprintImplementableEvent, Category = "Rathayuga|Combat")
	void OnShot(bool bHit, const FHitResult& HitResult);

	/** After Interact found something (Target may be null when nothing usable was in front). */
	UFUNCTION(BlueprintImplementableEvent, Category = "Rathayuga|Interaction")
	void OnInteracted(AActor* Target);

	USpringArmComponent* GetCameraBoom() const { return CameraBoom; }
	UCameraComponent* GetFollowCamera() const { return FollowCamera; }
	const FRathayugaInputSet& GetInputSet() const { return InputSet; }

	static float KmhToCmPerS(float Kmh) { return Kmh * 100000.f / 3600.f; }

	virtual void Tick(float DeltaSeconds) override;
	virtual void SetupPlayerInputComponent(UInputComponent* PlayerInputComponent) override;
	virtual void PawnClientRestart() override;

protected:
	virtual void BeginPlay() override;

private:
	UPROPERTY(VisibleAnywhere, Category = "Rathayuga|Camera")
	TObjectPtr<USpringArmComponent> CameraBoom;

	UPROPERTY(VisibleAnywhere, Category = "Rathayuga|Camera")
	TObjectPtr<UCameraComponent> FollowCamera;

	UPROPERTY(Transient)
	FRathayugaInputSet InputSet;

	UPROPERTY(Transient)
	TObjectPtr<URathayugaHeroData> HeroData;

	bool bRunHeld = false;
	bool bRunToggled = false;
	bool bAiming = false;
	bool bPlacedOnGround = false;
	float WaitingForGroundS = 0.f;
	float ReleaseTimeLeftS = 0.f;
	FName CurrentClip;

	void EnsureInputSet();
	void ApplyHeroData();
	void TryPlaceOnGround();
	void UpdateMoveSpeed();
	void UpdateCamera(float DeltaSeconds);
	void UpdateAnimation(float DeltaSeconds);
	void PlayClip(FName ClipName, float PlayRate);
	/** 0 at walking speed, 1 at full run. */
	float RunFactor() const;

	void OnMoveInput(const FInputActionValue& Value);
	void OnLookInput(const FInputActionValue& Value);
	void OnRunStarted(const FInputActionValue& Value);
	void OnRunCompleted(const FInputActionValue& Value);
	void OnRunToggle(const FInputActionValue& Value);
	void OnInteractInput(const FInputActionValue& Value);
	void OnAimStarted(const FInputActionValue& Value);
	void OnAimCompleted(const FInputActionValue& Value);
	void OnShootInput(const FInputActionValue& Value);
};
