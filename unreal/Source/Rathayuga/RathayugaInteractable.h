// Anything the player can use with the Interact action (E, gamepad X / Square, the USE touch button): doors, NPCs,
// pick-ups, mission givers. Mission and dialogue systems implement it when they are ported (doc 17, "Porting plan").
#pragma once

#include "CoreMinimal.h"
#include "UObject/Interface.h"
#include "RathayugaInteractable.generated.h"

UINTERFACE(MinimalAPI)
class URathayugaInteractable : public UInterface
{
	GENERATED_BODY()
};

class RATHAYUGA_API IRathayugaInteractable
{
	GENERATED_BODY()

public:
	/** The player used this. InteractingActor is the player's pawn. */
	virtual void Interact(AActor* InteractingActor) = 0;

	/** Short text for the prompt ("Talk", "Open"). */
	virtual FText GetInteractPrompt() const;
};
