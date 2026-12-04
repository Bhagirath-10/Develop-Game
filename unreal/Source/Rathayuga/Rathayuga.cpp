// RATHAYUGA game module.
#include "Rathayuga.h"
#include "Misc/CommandLine.h"
#include "Misc/Parse.h"
#include "Modules/ModuleManager.h"

DEFINE_LOG_CATEGORY(LogRathayuga);

namespace RathayugaPlatform
{
	bool IsPhoneTier()
	{
		if (FParse::Param(FCommandLine::Get(), TEXT("RathayugaPc")))
		{
			return false;
		}
		if (FParse::Param(FCommandLine::Get(), TEXT("RathayugaPhone")))
		{
			return true;
		}
#if PLATFORM_ANDROID || PLATFORM_IOS
		return true;
#else
		return false;
#endif
	}

	bool WantsTouchControls()
	{
#if PLATFORM_ANDROID || PLATFORM_IOS
		return true;
#else
		return FParse::Param(FCommandLine::Get(), TEXT("RathayugaTouch"));
#endif
	}
}

IMPLEMENT_PRIMARY_GAME_MODULE(FDefaultGameModuleImpl, Rathayuga, "Rathayuga");
