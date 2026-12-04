// The player's input actions and keys: see RathayugaInput.h.
#include "RathayugaInput.h"
#include "EnhancedActionKeyMapping.h"
#include "InputAction.h"
#include "InputCoreTypes.h"
#include "InputMappingContext.h"
#include "InputModifiers.h"

bool FRathayugaInputSet::IsValid() const
{
	return Context != nullptr && Move != nullptr && Look != nullptr && Run != nullptr && RunToggle != nullptr
		&& Interact != nullptr && Aim != nullptr && Shoot != nullptr && Jump != nullptr;
}

TArray<UInputAction*> FRathayugaInputSet::AllActions() const
{
	return {Move, Look, Run, RunToggle, Interact, Aim, Shoot, Jump};
}

namespace RathayugaInputLocal
{
	UInputAction* MakeAction(UObject* Outer, const TCHAR* ActionName, EInputActionValueType ValueType)
	{
		UInputAction* Action = NewObject<UInputAction>(Outer, MakeUniqueObjectName(Outer, UInputAction::StaticClass(), FName(ActionName)), RF_Transient);
		Action->ValueType = ValueType;
		return Action;
	}

	/** Moves a 1D key's value from X to Y (forward / back keys of a 2D action). */
	void AddSwizzle(UInputMappingContext* Ctx, FEnhancedActionKeyMapping& Mapping)
	{
		UInputModifierSwizzleAxis* Swizzle = NewObject<UInputModifierSwizzleAxis>(Ctx);
		Swizzle->Order = EInputAxisSwizzle::YXZ;
		Mapping.Modifiers.Add(Swizzle);
	}

	void AddNegate(UInputMappingContext* Ctx, FEnhancedActionKeyMapping& Mapping)
	{
		Mapping.Modifiers.Add(NewObject<UInputModifierNegate>(Ctx));
	}

	void AddDeadZone(UInputMappingContext* Ctx, FEnhancedActionKeyMapping& Mapping)
	{
		UInputModifierDeadZone* Dead = NewObject<UInputModifierDeadZone>(Ctx);
		Dead->LowerThreshold = RathayugaInput::StickDeadZone;
		Dead->Type = EDeadZoneType::Axial;
		Mapping.Modifiers.Add(Dead);
	}

	void AddScalar(UInputMappingContext* Ctx, FEnhancedActionKeyMapping& Mapping, const FVector& Scale)
	{
		UInputModifierScalar* Scalar = NewObject<UInputModifierScalar>(Ctx);
		Scalar->Scalar = Scale;
		Mapping.Modifiers.Add(Scalar);
	}

	void AddPerSecond(UInputMappingContext* Ctx, FEnhancedActionKeyMapping& Mapping)
	{
		Mapping.Modifiers.Add(NewObject<UInputModifierScaleByDeltaTime>(Ctx));
	}
}

FRathayugaInputSet RathayugaInput::BuildInputSet(UObject* Outer)
{
	using namespace RathayugaInputLocal;

	FRathayugaInputSet Set;
	UInputMappingContext* Ctx = NewObject<UInputMappingContext>(Outer, MakeUniqueObjectName(Outer, UInputMappingContext::StaticClass(), FName(TEXT("IMC_Rathayuga"))), RF_Transient);
	UInputAction* Move = MakeAction(Outer, TEXT("IA_Move"), EInputActionValueType::Axis2D);
	UInputAction* Look = MakeAction(Outer, TEXT("IA_Look"), EInputActionValueType::Axis2D);
	UInputAction* Run = MakeAction(Outer, TEXT("IA_Run"), EInputActionValueType::Boolean);
	UInputAction* RunToggle = MakeAction(Outer, TEXT("IA_RunToggle"), EInputActionValueType::Boolean);
	UInputAction* Interact = MakeAction(Outer, TEXT("IA_Interact"), EInputActionValueType::Boolean);
	UInputAction* Aim = MakeAction(Outer, TEXT("IA_Aim"), EInputActionValueType::Boolean);
	UInputAction* Shoot = MakeAction(Outer, TEXT("IA_Shoot"), EInputActionValueType::Boolean);
	UInputAction* Jump = MakeAction(Outer, TEXT("IA_Jump"), EInputActionValueType::Boolean);

	auto Map = [Ctx](UInputAction* Action, const FKey& Key) -> FEnhancedActionKeyMapping& { return Ctx->MapKey(Action, Key); };

	// Move: W = forward (+Y), S = back, D = right (+X), A = left; left stick X right, Y forward.
	AddSwizzle(Ctx, Map(Move, EKeys::W));
	{
		FEnhancedActionKeyMapping& Back = Map(Move, EKeys::S);
		AddSwizzle(Ctx, Back);
		AddNegate(Ctx, Back);
	}
	AddNegate(Ctx, Map(Move, EKeys::A));
	Map(Move, EKeys::D);
	AddDeadZone(Ctx, Map(Move, EKeys::Gamepad_LeftX));
	{
		FEnhancedActionKeyMapping& StickY = Map(Move, EKeys::Gamepad_LeftY);
		AddDeadZone(Ctx, StickY);
		AddSwizzle(Ctx, StickY);
	}

	// Look: mouse (counts per frame -> degrees), right stick (full stick -> degrees per second).
	AddScalar(Ctx, Map(Look, EKeys::Mouse2D), FVector(MouseDegreesPerCount, MouseDegreesPerCount, 1.0));
	{
		FEnhancedActionKeyMapping& StickX = Map(Look, EKeys::Gamepad_RightX);
		AddDeadZone(Ctx, StickX);
		AddPerSecond(Ctx, StickX);
		AddScalar(Ctx, StickX, FVector(StickYawDegPerS, StickPitchDegPerS, 1.0));
	}
	{
		FEnhancedActionKeyMapping& StickY = Map(Look, EKeys::Gamepad_RightY);
		AddDeadZone(Ctx, StickY);
		AddSwizzle(Ctx, StickY);
		AddPerSecond(Ctx, StickY);
		AddScalar(Ctx, StickY, FVector(StickYawDegPerS, StickPitchDegPerS, 1.0));
	}

	Map(Run, EKeys::LeftShift);
	Map(Run, EKeys::Gamepad_LeftShoulder);
	Map(RunToggle, EKeys::CapsLock);
	Map(RunToggle, EKeys::Gamepad_LeftThumbstick);

	Map(Interact, EKeys::E);
	Map(Interact, EKeys::Gamepad_FaceButton_Left);

	Map(Aim, EKeys::RightMouseButton);
	Map(Aim, EKeys::Gamepad_LeftTriggerAxis);

	Map(Shoot, EKeys::LeftMouseButton);
	Map(Shoot, EKeys::Gamepad_RightTriggerAxis);

	Map(Jump, EKeys::SpaceBar);
	Map(Jump, EKeys::Gamepad_FaceButton_Bottom);

	Set.Context = Ctx;
	Set.Move = Move;
	Set.Look = Look;
	Set.Run = Run;
	Set.RunToggle = RunToggle;
	Set.Interact = Interact;
	Set.Aim = Aim;
	Set.Shoot = Shoot;
	Set.Jump = Jump;
	return Set;
}
