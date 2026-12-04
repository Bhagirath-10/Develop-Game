// The hero on foot: see RathayugaCharacter.h.
#include "RathayugaCharacter.h"
#include "Rathayuga.h"
#include "RathayugaHeroData.h"
#include "RathayugaInteractable.h"
#include "Animation/AnimSequence.h"
#include "Camera/CameraComponent.h"
#include "Components/CapsuleComponent.h"
#include "Components/InputComponent.h"
#include "Components/SkeletalMeshComponent.h"
#include "Engine/LocalPlayer.h"
#include "Engine/World.h"
#include "EnhancedInputComponent.h"
#include "EnhancedInputSubsystems.h"
#include "GameFramework/CharacterMovementComponent.h"
#include "GameFramework/Controller.h"
#include "GameFramework/PlayerController.h"
#include "GameFramework/SpringArmComponent.h"
#include "InputActionValue.h"
#include "CollisionQueryParams.h"

namespace RathayugaCharacterLocal
{
	const FName ClipIdle(TEXT("idle"));
	const FName ClipWalk(TEXT("walk"));
	const FName ClipRun(TEXT("run"));
	const FName ClipBowHold(TEXT("bow_hold"));
	const FName ClipBowRelease(TEXT("bow_release"));
	/** Capsule radius (cm) and the share of the body height where the camera pivot sits (1.55 m of 1.76 m). */
	constexpr float CapsuleRadiusCm = 34.f;
	constexpr float PivotShareOfHeight = 0.88f;
}

ARathayugaCharacter::ARathayugaCharacter()
{
	using namespace RathayugaCharacterLocal;
	PrimaryActorTick.bCanEverTick = true;

	GetCapsuleComponent()->InitCapsuleSize(CapsuleRadiusCm, 88.f);

	bUseControllerRotationPitch = false;
	bUseControllerRotationYaw = false;
	bUseControllerRotationRoll = false;

	UCharacterMovementComponent* CMC = GetCharacterMovement();
	CMC->bOrientRotationToMovement = true;
	CMC->RotationRate = FRotator(0.0, 540.0, 0.0);
	CMC->MaxWalkSpeed = KmhToCmPerS(WalkSpeedKmh);
	CMC->MinAnalogWalkSpeed = 20.f;
	CMC->BrakingDecelerationWalking = 1400.f;
	CMC->JumpZVelocity = 420.f;
	CMC->AirControl = 0.3f;

	CameraBoom = CreateDefaultSubobject<USpringArmComponent>(TEXT("CameraBoom"));
	CameraBoom->SetupAttachment(RootComponent);
	CameraBoom->SetRelativeLocation(FVector(0.0, 0.0, 176.0 * PivotShareOfHeight - 88.0));
	CameraBoom->TargetArmLength = ArmLengthCm;
	CameraBoom->SocketOffset = ShoulderOffsetCm;
	CameraBoom->bUsePawnControlRotation = true;
	CameraBoom->bDoCollisionTest = true;
	CameraBoom->ProbeSize = 12.f;
	CameraBoom->bEnableCameraLag = true;
	CameraBoom->CameraLagSpeed = 9.f;

	FollowCamera = CreateDefaultSubobject<UCameraComponent>(TEXT("FollowCamera"));
	FollowCamera->SetupAttachment(CameraBoom, USpringArmComponent::SocketName);
	FollowCamera->bUsePawnControlRotation = false;
	FollowCamera->SetFieldOfView(BaseFovDeg);

	GetMesh()->SetRelativeLocation(FVector(0.0, 0.0, -88.0));
	GetMesh()->SetRelativeRotation(FRotator(0.0, -90.0, 0.0));
	GetMesh()->SetCollisionProfileName(TEXT("CharacterMesh"));

	HeroDataAsset = TSoftObjectPtr<URathayugaHeroData>(URathayugaHeroData::DefaultAssetPath());
}

void ARathayugaCharacter::BeginPlay()
{
	Super::BeginPlay();
	ApplyHeroData();
	UpdateMoveSpeed();
	FollowCamera->SetFieldOfView(BaseFovDeg);
	// Wait in the air until the ground has streamed in.
	bPlacedOnGround = false;
	GetCharacterMovement()->SetMovementMode(MOVE_None);
	TryPlaceOnGround();
}

void ARathayugaCharacter::ApplyHeroData()
{
	using namespace RathayugaCharacterLocal;
	URathayugaHeroData* Hero = HeroDataAsset.IsNull() ? nullptr : HeroDataAsset.LoadSynchronous();
	if (Hero == nullptr || Hero->Mesh == nullptr)
	{
		UE_LOG(LogRathayuga, Warning, TEXT("Hero data %s not found or without mesh: the hero is an invisible capsule (run unreal/Scripts/import_assets.py)"),
			*HeroDataAsset.ToString());
		return;
	}
	HeroData = Hero;
	const float HalfHeight = FMath::Max(60.f, Hero->HeightM * 50.f);
	GetCapsuleComponent()->SetCapsuleSize(CapsuleRadiusCm, HalfHeight);
	USkeletalMeshComponent* Body = GetMesh();
	Body->SetSkeletalMeshAsset(Hero->Mesh);
	Body->SetRelativeLocation(FVector(0.0, 0.0, -static_cast<double>(HalfHeight)));
	Body->SetRelativeRotation(FRotator(0.0, static_cast<double>(Hero->MeshYawDeg), 0.0));
	Body->SetRelativeScale3D(FVector(static_cast<double>(FMath::Max(0.01f, Hero->MeshScale))));
	CameraBoom->SetRelativeLocation(FVector(0.0, 0.0, static_cast<double>(Hero->HeightM * 100.f * PivotShareOfHeight - HalfHeight)));
	PlayClip(ClipIdle, 1.f);
}

void ARathayugaCharacter::TryPlaceOnGround()
{
	UWorld* World = GetWorld();
	if (World == nullptr || bPlacedOnGround)
	{
		return;
	}
	const FVector Here = GetActorLocation();
	const FVector From(Here.X, Here.Y, Here.Z + 50000.0);
	const FVector To(Here.X, Here.Y, Here.Z - 200000.0);
	FCollisionQueryParams Params(SCENE_QUERY_STAT(RathayugaGround), true, this);
	FHitResult Ground;
	if (!World->LineTraceSingleByChannel(Ground, From, To, ECC_Visibility, Params))
	{
		return;
	}
	const double HalfHeight = static_cast<double>(GetCapsuleComponent()->GetScaledCapsuleHalfHeight());
	SetActorLocation(Ground.ImpactPoint + FVector(0.0, 0.0, HalfHeight + 2.0), false, nullptr, ETeleportType::TeleportPhysics);
	GetCharacterMovement()->SetMovementMode(MOVE_Walking);
	bPlacedOnGround = true;
	UE_LOG(LogRathayuga, Display, TEXT("Hero placed on the ground at %s after %.1f s"), *GetActorLocation().ToString(), WaitingForGroundS);
}

void ARathayugaCharacter::Tick(float DeltaSeconds)
{
	Super::Tick(DeltaSeconds);
	if (!bPlacedOnGround)
	{
		WaitingForGroundS += DeltaSeconds;
		TryPlaceOnGround();
	}
	UpdateMoveSpeed();
	UpdateCamera(DeltaSeconds);
	UpdateAnimation(DeltaSeconds);
}

bool ARathayugaCharacter::IsRunning() const
{
	return (bRunHeld || bRunToggled) && !bAiming;
}

float ARathayugaCharacter::GetSpeedKmh() const
{
	return static_cast<float>(GetVelocity().Size2D()) * 0.036f;
}

float ARathayugaCharacter::RunFactor() const
{
	const float Walk = KmhToCmPerS(WalkSpeedKmh);
	const float RunCm = KmhToCmPerS(RunSpeedKmh);
	const float Speed = static_cast<float>(GetVelocity().Size2D());
	const float Span = RunCm - 1.2f * Walk;
	return Span > 1.f ? FMath::Clamp((Speed - 1.2f * Walk) / Span, 0.f, 1.f) : 0.f;
}

void ARathayugaCharacter::UpdateMoveSpeed()
{
	GetCharacterMovement()->MaxWalkSpeed = KmhToCmPerS(IsRunning() ? RunSpeedKmh : WalkSpeedKmh);
}

void ARathayugaCharacter::UpdateCamera(float DeltaSeconds)
{
	const float RunF = RunFactor();
	const float TargetFov = bAiming ? AimFovDeg : BaseFovDeg + RunFovBonusDeg * RunF;
	const float TargetArm = bAiming ? AimArmLengthCm : ArmLengthCm * (1.f + RunArmFactor * RunF);
	const FVector TargetOffset = bAiming ? AimOffsetCm : ShoulderOffsetCm;
	FollowCamera->SetFieldOfView(FMath::FInterpTo(FollowCamera->FieldOfView, TargetFov, DeltaSeconds, 6.f));
	CameraBoom->TargetArmLength = FMath::FInterpTo(CameraBoom->TargetArmLength, TargetArm, DeltaSeconds, 6.f);
	CameraBoom->SocketOffset = FMath::VInterpTo(CameraBoom->SocketOffset, TargetOffset, DeltaSeconds, 8.f);
}

void ARathayugaCharacter::PlayClip(FName ClipName, float PlayRate)
{
	if (HeroData == nullptr)
	{
		return;
	}
	const FRathayugaClip* Clip = HeroData->FindClip(ClipName);
	if (Clip == nullptr)
	{
		Clip = HeroData->FindClip(RathayugaCharacterLocal::ClipIdle);
		if (Clip == nullptr)
		{
			return;
		}
	}
	USkeletalMeshComponent* Body = GetMesh();
	if (Clip->Name != CurrentClip)
	{
		Body->PlayAnimation(Clip->Anim, Clip->bLoop);
		CurrentClip = Clip->Name;
	}
	Body->SetPlayRate(PlayRate);
}

void ARathayugaCharacter::UpdateAnimation(float DeltaSeconds)
{
	using namespace RathayugaCharacterLocal;
	if (HeroData == nullptr)
	{
		return;
	}
	if (ReleaseTimeLeftS > 0.f)
	{
		ReleaseTimeLeftS -= DeltaSeconds;
		return; // Let the release clip finish.
	}
	if (bAiming && HeroData->FindClip(ClipBowHold) != nullptr)
	{
		PlayClip(ClipBowHold, 1.f);
		return;
	}
	const float SpeedMps = static_cast<float>(GetVelocity().Size2D()) / 100.f;
	if (SpeedMps < 0.1f)
	{
		PlayClip(ClipIdle, 1.f);
		return;
	}
	const float WalkMps = WalkSpeedKmh / 3.6f;
	const float RunMps = RunSpeedKmh / 3.6f;
	const FName Want = SpeedMps < 0.5f * (WalkMps + RunMps) ? ClipWalk : ClipRun;
	const FRathayugaClip* Clip = HeroData->FindClip(Want);
	const float ClipSpeed = (Clip != nullptr && Clip->SpeedMps > 0.01f) ? Clip->SpeedMps : (Want == ClipWalk ? WalkMps : RunMps);
	PlayClip(Want, FMath::Clamp(SpeedMps / ClipSpeed, 0.5f, 2.f));
}

// ---------------------------------------------------------------- input

void ARathayugaCharacter::EnsureInputSet()
{
	if (!InputSet.IsValid())
	{
		InputSet = RathayugaInput::BuildInputSet(this);
	}
}

void ARathayugaCharacter::SetupPlayerInputComponent(UInputComponent* PlayerInputComponent)
{
	Super::SetupPlayerInputComponent(PlayerInputComponent);
	EnsureInputSet();
	UEnhancedInputComponent* Eic = Cast<UEnhancedInputComponent>(PlayerInputComponent);
	if (Eic == nullptr)
	{
		UE_LOG(LogRathayuga, Error, TEXT("Input component is not an EnhancedInputComponent: check DefaultInput.ini DefaultInputComponentClass"));
		return;
	}
	Eic->BindAction(InputSet.Move.Get(), ETriggerEvent::Triggered, this, &ARathayugaCharacter::OnMoveInput);
	Eic->BindAction(InputSet.Look.Get(), ETriggerEvent::Triggered, this, &ARathayugaCharacter::OnLookInput);
	Eic->BindAction(InputSet.Run.Get(), ETriggerEvent::Started, this, &ARathayugaCharacter::OnRunStarted);
	Eic->BindAction(InputSet.Run.Get(), ETriggerEvent::Completed, this, &ARathayugaCharacter::OnRunCompleted);
	Eic->BindAction(InputSet.RunToggle.Get(), ETriggerEvent::Started, this, &ARathayugaCharacter::OnRunToggle);
	Eic->BindAction(InputSet.Interact.Get(), ETriggerEvent::Started, this, &ARathayugaCharacter::OnInteractInput);
	Eic->BindAction(InputSet.Aim.Get(), ETriggerEvent::Started, this, &ARathayugaCharacter::OnAimStarted);
	Eic->BindAction(InputSet.Aim.Get(), ETriggerEvent::Completed, this, &ARathayugaCharacter::OnAimCompleted);
	Eic->BindAction(InputSet.Shoot.Get(), ETriggerEvent::Started, this, &ARathayugaCharacter::OnShootInput);
	Eic->BindAction(InputSet.Jump.Get(), ETriggerEvent::Started, this, &ACharacter::Jump);
	Eic->BindAction(InputSet.Jump.Get(), ETriggerEvent::Completed, this, &ACharacter::StopJumping);
}

void ARathayugaCharacter::PawnClientRestart()
{
	Super::PawnClientRestart();
	EnsureInputSet();
	const APlayerController* PC = Cast<APlayerController>(GetController());
	const ULocalPlayer* LP = PC != nullptr ? PC->GetLocalPlayer() : nullptr;
	UEnhancedInputLocalPlayerSubsystem* InputSub = LP != nullptr ? LP->GetSubsystem<UEnhancedInputLocalPlayerSubsystem>() : nullptr;
	if (InputSub != nullptr)
	{
		InputSub->RemoveMappingContext(InputSet.Context);
		InputSub->AddMappingContext(InputSet.Context, 0);
	}
}

void ARathayugaCharacter::OnMoveInput(const FInputActionValue& Value)
{
	const FVector2D Axis = Value.Get<FVector2D>();
	const FRotator YawOnly(0.0, GetControlRotation().Yaw, 0.0);
	const FRotationMatrix Basis(YawOnly);
	AddMovementInput(Basis.GetUnitAxis(EAxis::X), static_cast<float>(Axis.Y));
	AddMovementInput(Basis.GetUnitAxis(EAxis::Y), static_cast<float>(Axis.X));
}

void ARathayugaCharacter::OnLookInput(const FInputActionValue& Value)
{
	AController* Ctrl = GetController();
	if (Ctrl == nullptr)
	{
		return;
	}
	const FVector2D Axis = Value.Get<FVector2D>();
	FRotator Rot = Ctrl->GetControlRotation();
	Rot.Yaw = FRotator::NormalizeAxis(Rot.Yaw + Axis.X);
	Rot.Pitch = FMath::ClampAngle(Rot.Pitch + Axis.Y, static_cast<double>(PitchMinDeg), static_cast<double>(PitchMaxDeg));
	Rot.Roll = 0.0;
	Ctrl->SetControlRotation(Rot);
}

void ARathayugaCharacter::OnRunStarted(const FInputActionValue& Value)
{
	SetRunHeld(true);
}

void ARathayugaCharacter::OnRunCompleted(const FInputActionValue& Value)
{
	SetRunHeld(false);
}

void ARathayugaCharacter::OnRunToggle(const FInputActionValue& Value)
{
	ToggleRun();
}

void ARathayugaCharacter::OnInteractInput(const FInputActionValue& Value)
{
	Interact();
}

void ARathayugaCharacter::OnAimStarted(const FInputActionValue& Value)
{
	SetAiming(true);
}

void ARathayugaCharacter::OnAimCompleted(const FInputActionValue& Value)
{
	SetAiming(false);
}

void ARathayugaCharacter::OnShootInput(const FInputActionValue& Value)
{
	Shoot();
}

// ---------------------------------------------------------------- actions

void ARathayugaCharacter::SetRunHeld(bool bHeld)
{
	bRunHeld = bHeld;
	UpdateMoveSpeed();
}

void ARathayugaCharacter::ToggleRun()
{
	bRunToggled = !bRunToggled;
	UpdateMoveSpeed();
}

void ARathayugaCharacter::SetAiming(bool bAim)
{
	bAiming = bAim;
	bUseControllerRotationYaw = bAim;
	GetCharacterMovement()->bOrientRotationToMovement = !bAim;
	UpdateMoveSpeed();
}

void ARathayugaCharacter::Shoot()
{
	using namespace RathayugaCharacterLocal;
	UWorld* World = GetWorld();
	if (World == nullptr)
	{
		return;
	}
	const FVector From = FollowCamera->GetComponentLocation();
	const FVector To = From + FollowCamera->GetForwardVector() * (static_cast<double>(ShootRangeM) * 100.0);
	FCollisionQueryParams Params(SCENE_QUERY_STAT(RathayugaShot), true, this);
	FHitResult HitResult;
	const bool bHit = World->LineTraceSingleByChannel(HitResult, From, To, ECC_Visibility, Params);
	if (HeroData != nullptr)
	{
		if (const FRathayugaClip* Release = HeroData->FindClip(ClipBowRelease))
		{
			PlayClip(ClipBowRelease, 1.f);
			ReleaseTimeLeftS = Release->Anim->GetPlayLength();
		}
	}
	UE_LOG(LogRathayuga, Verbose, TEXT("Shot: %s"), bHit && HitResult.GetActor() != nullptr ? *HitResult.GetActor()->GetName() : TEXT("nothing"));
	OnShot(bHit, HitResult);
}

void ARathayugaCharacter::Interact()
{
	UWorld* World = GetWorld();
	if (World == nullptr)
	{
		return;
	}
	const FVector From = GetActorLocation();
	const FVector To = From + GetActorForwardVector() * static_cast<double>(InteractRangeCm);
	FCollisionQueryParams Params(SCENE_QUERY_STAT(RathayugaInteract), false, this);
	FHitResult HitResult;
	AActor* Target = nullptr;
	if (World->SweepSingleByChannel(HitResult, From, To, FQuat::Identity, ECC_Visibility, FCollisionShape::MakeSphere(30.f), Params))
	{
		AActor* HitActor = HitResult.GetActor();
		if (IRathayugaInteractable* Usable = Cast<IRathayugaInteractable>(HitActor))
		{
			Usable->Interact(this);
			Target = HitActor;
		}
	}
	OnInteracted(Target);
}
