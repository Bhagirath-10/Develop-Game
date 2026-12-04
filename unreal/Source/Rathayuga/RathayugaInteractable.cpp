// Anything the player can use: see RathayugaInteractable.h.
#include "RathayugaInteractable.h"

FText IRathayugaInteractable::GetInteractPrompt() const
{
	return NSLOCTEXT("Rathayuga", "InteractUse", "Use");
}
