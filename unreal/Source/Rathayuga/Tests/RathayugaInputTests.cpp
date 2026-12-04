// Input (RathayugaInput.h): every action has a keyboard/mouse key and a gamepad key, and the move keys point the
// right way.
#include "Misc/AutomationTest.h"
#include "EnhancedActionKeyMapping.h"
#include "InputAction.h"
#include "InputCoreTypes.h"
#include "InputMappingContext.h"
#include "InputModifiers.h"
#include "UObject/Package.h"
#include "RathayugaInput.h"

#if WITH_DEV_AUTOMATION_TESTS

IMPLEMENT_SIMPLE_AUTOMATION_TEST(FRathayugaInputMappingsTest, "Rathayuga.Input.Mappings",
	EAutomationTestFlags::EditorContext | EAutomationTestFlags::ProductFilter)
bool FRathayugaInputMappingsTest::RunTest(const FString& Parameters)
{
	const FRathayugaInputSet Set = RathayugaInput::BuildInputSet(GetTransientPackage());
	if (!TestTrue(TEXT("all actions made"), Set.IsValid()))
	{
		return false;
	}
	const TArray<FEnhancedActionKeyMapping>& Mappings = Set.Context->GetMappings();
	for (const UInputAction* Action : Set.AllActions())
	{
		bool bKeyboardOrMouse = false;
		bool bGamepad = false;
		for (const FEnhancedActionKeyMapping& M : Mappings)
		{
			if (M.Action.Get() != Action)
			{
				continue;
			}
			bGamepad |= M.Key.IsGamepadKey();
			bKeyboardOrMouse |= !M.Key.IsGamepadKey() && !M.Key.IsTouch();
		}
		TestTrue(FString::Printf(TEXT("%s has a keyboard or mouse key"), *Action->GetName()), bKeyboardOrMouse);
		TestTrue(FString::Printf(TEXT("%s has a gamepad key"), *Action->GetName()), bGamepad);
	}
	TestTrue(TEXT("Move is 2D"), Set.Move->ValueType == EInputActionValueType::Axis2D);
	TestTrue(TEXT("Look is 2D"), Set.Look->ValueType == EInputActionValueType::Axis2D);

	// W must reach the forward axis (Y) through a swizzle; S also negates; A negates; D is plain.
	auto Modifiers = [&Mappings, &Set](const FKey& Key, bool& bSwizzle, bool& bNegate)
	{
		bSwizzle = false;
		bNegate = false;
		for (const FEnhancedActionKeyMapping& M : Mappings)
		{
			if (M.Action.Get() == Set.Move.Get() && M.Key == Key)
			{
				for (const UInputModifier* Mod : M.Modifiers)
				{
					bSwizzle |= Mod != nullptr && Mod->IsA<UInputModifierSwizzleAxis>();
					bNegate |= Mod != nullptr && Mod->IsA<UInputModifierNegate>();
				}
				return true;
			}
		}
		return false;
	};
	bool bSwizzle = false;
	bool bNegate = false;
	TestTrue(TEXT("W mapped"), Modifiers(EKeys::W, bSwizzle, bNegate) && bSwizzle && !bNegate);
	TestTrue(TEXT("S mapped"), Modifiers(EKeys::S, bSwizzle, bNegate) && bSwizzle && bNegate);
	TestTrue(TEXT("A mapped"), Modifiers(EKeys::A, bSwizzle, bNegate) && !bSwizzle && bNegate);
	TestTrue(TEXT("D mapped"), Modifiers(EKeys::D, bSwizzle, bNegate) && !bSwizzle && !bNegate);
	TestTrue(TEXT("left stick Y is forward"), Modifiers(EKeys::Gamepad_LeftY, bSwizzle, bNegate) && bSwizzle && !bNegate);

	// Building twice gives separate objects (one set per character).
	const FRathayugaInputSet Again = RathayugaInput::BuildInputSet(GetTransientPackage());
	TestTrue(TEXT("second set is separate"), Again.IsValid() && Again.Move.Get() != Set.Move.Get() && Again.Context.Get() != Set.Context.Get());
	return true;
}

#endif // WITH_DEV_AUTOMATION_TESTS
