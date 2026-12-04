// On-screen buttons: see SRathayugaTouchControls.h.
#include "SRathayugaTouchControls.h"
#include "RathayugaCharacter.h"
#include "GameFramework/PlayerController.h"
#include "Styling/CoreStyle.h"
#include "Widgets/Input/SButton.h"
#include "Widgets/Layout/SBox.h"
#include "Widgets/SBoxPanel.h"
#include "Widgets/SOverlay.h"
#include "Widgets/Text/STextBlock.h"

#define LOCTEXT_NAMESPACE "RathayugaTouch"

namespace RathayugaTouchLocal
{
	constexpr float ButtonSize = 96.f;
	constexpr float ButtonGap = 14.f;
}

ARathayugaCharacter* SRathayugaTouchControls::GetHero() const
{
	const APlayerController* PC = OwnerController.Get();
	return PC != nullptr ? Cast<ARathayugaCharacter>(PC->GetPawn()) : nullptr;
}

TSharedRef<SWidget> SRathayugaTouchControls::MakeButton(const FText& Label, FSimpleDelegate OnDown, FSimpleDelegate OnUp)
{
	using namespace RathayugaTouchLocal;
	return SNew(SBox)
		.WidthOverride(ButtonSize)
		.HeightOverride(ButtonSize)
		[
			SNew(SButton)
			.HAlign(HAlign_Center)
			.VAlign(VAlign_Center)
			.ButtonColorAndOpacity(FLinearColor(0.08f, 0.06f, 0.04f, 0.45f))
			.OnPressed(OnDown)
			.OnReleased(OnUp)
			[
				SNew(STextBlock)
				.Text(Label)
				.Font(FCoreStyle::GetDefaultFontStyle("Bold", 16))
				.ColorAndOpacity(FLinearColor(1.f, 0.93f, 0.8f, 0.95f))
			]
		];
}

void SRathayugaTouchControls::Construct(const FArguments& InArgs)
{
	using namespace RathayugaTouchLocal;
	OwnerController = InArgs._OwnerController;
	const TWeakPtr<SRathayugaTouchControls> WeakSelf = SharedThis(this);

	auto WithHero = [WeakSelf](TFunction<void(ARathayugaCharacter&)> Fn)
	{
		return FSimpleDelegate::CreateLambda([WeakSelf, Fn]()
		{
			const TSharedPtr<SRathayugaTouchControls> Self = WeakSelf.Pin();
			if (ARathayugaCharacter* Hero = Self.IsValid() ? Self->GetHero() : nullptr)
			{
				Fn(*Hero);
			}
		});
	};
	const FSimpleDelegate Nothing;

	ChildSlot
	[
		SNew(SOverlay)
		.Visibility(EVisibility::SelfHitTestInvisible)
		+ SOverlay::Slot()
		.HAlign(HAlign_Right)
		.VAlign(VAlign_Bottom)
		.Padding(FMargin(0.f, 0.f, 220.f, 40.f))
		[
			SNew(SVerticalBox)
			.Visibility(EVisibility::SelfHitTestInvisible)
			+ SVerticalBox::Slot().AutoHeight().Padding(ButtonGap)
			[
				SNew(SHorizontalBox)
				.Visibility(EVisibility::SelfHitTestInvisible)
				+ SHorizontalBox::Slot().AutoWidth().Padding(ButtonGap)
				[
					MakeButton(LOCTEXT("Use", "USE"), WithHero([](ARathayugaCharacter& H) { H.Interact(); }), Nothing)
				]
				+ SHorizontalBox::Slot().AutoWidth().Padding(ButtonGap)
				[
					MakeButton(LOCTEXT("Shoot", "SHOOT"), WithHero([](ARathayugaCharacter& H) { H.Shoot(); }), Nothing)
				]
			]
			+ SVerticalBox::Slot().AutoHeight().Padding(ButtonGap)
			[
				SNew(SHorizontalBox)
				.Visibility(EVisibility::SelfHitTestInvisible)
				+ SHorizontalBox::Slot().AutoWidth().Padding(ButtonGap)
				[
					MakeButton(LOCTEXT("Run", "RUN"), WithHero([](ARathayugaCharacter& H) { H.ToggleRun(); }), Nothing)
				]
				+ SHorizontalBox::Slot().AutoWidth().Padding(ButtonGap)
				[
					MakeButton(LOCTEXT("Aim", "AIM"),
						WithHero([](ARathayugaCharacter& H) { H.SetAiming(true); }),
						WithHero([](ARathayugaCharacter& H) { H.SetAiming(false); }))
				]
			]
		]
	];
}

#undef LOCTEXT_NAMESPACE
