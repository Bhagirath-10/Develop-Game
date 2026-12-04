// RATHAYUGA game module: the log category and the platform tier shared by every file of the module.
#pragma once

#include "CoreMinimal.h"

RATHAYUGA_API DECLARE_LOG_CATEGORY_EXTERN(LogRathayuga, Log, All);

namespace RathayugaPlatform
{
	/** True on phones (Android, iOS) and when the command line has -RathayugaPhone (to try phone settings on a PC).
	 *  -RathayugaPc forces the PC tier. Phones get the 3 x 3 tile ring, shorter cull distances and fewer animals. */
	RATHAYUGA_API bool IsPhoneTier();
	/** True on phones and when the command line has -RathayugaTouch: show the on-screen buttons. */
	RATHAYUGA_API bool WantsTouchControls();
}
