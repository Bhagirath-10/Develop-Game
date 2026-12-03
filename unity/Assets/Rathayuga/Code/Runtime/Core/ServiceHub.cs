using System;
using System.Collections.Generic;

namespace Rathayuga.Core
{
    /// <summary>
    /// One place that holds the running game's services (doc 14 B2 rule 4, B9).
    ///
    /// Boot code makes a hub, fills it, and sets ServiceHub.Current. Gameplay code reads
    /// hub.World, hub.Npcs ... and never news up another system itself. Tests make their own
    /// hub with fake services, so tests do not share state.
    ///
    /// Extra services that have no named property (a minigame host, a weather system ...) use
    /// Register / Get.
    /// </summary>
    public sealed class ServiceHub
    {
        /// <summary>The hub of the running game. Set by boot code; null before boot.</summary>
        public static ServiceHub Current { get; set; }

        // Always there: made by the hub itself.
        public EventBus Bus { get; }
        public GameClock Clock { get; set; }
        public FloatingOrigin Origin { get; set; }
        public IRandom Random { get; set; }
        public GameData Data { get; set; }

        // Put in by the systems that own them.
        public IWorld World { get; set; }
        public INpcService Npcs { get; set; }
        public IInventory Inventory { get; set; }
        public ISaveService Save { get; set; }
        public IHud Hud { get; set; }

        private readonly Dictionary<Type, object> _extra = new Dictionary<Type, object>();

        /// <summary>A hub with a new bus, a clock, an origin at (8, 8) km and a random generator from the seed.</summary>
        public ServiceHub(ulong seed = 1)
        {
            Bus = new EventBus();
            Clock = new GameClock { Bus = Bus };
            Origin = new FloatingOrigin(FloatingOrigin.DefaultStartXKm, FloatingOrigin.DefaultStartYKm, Bus);
            Random = new SeededRandom(seed);
        }

        /// <summary>Adds (or replaces) an extra service, found later by its type T.</summary>
        public void Register<T>(T service) where T : class
        {
            _extra[typeof(T)] = service ?? throw new ArgumentNullException(nameof(service));
        }

        /// <summary>The extra service of type T. Throws if nobody registered one.</summary>
        public T Get<T>() where T : class
        {
            if (_extra.TryGetValue(typeof(T), out object s)) return (T)s;
            throw new InvalidOperationException("No service of type " + typeof(T).Name + " in the ServiceHub.");
        }

        /// <summary>The extra service of type T, or false if nobody registered one.</summary>
        public bool TryGet<T>(out T service) where T : class
        {
            if (_extra.TryGetValue(typeof(T), out object s))
            {
                service = (T)s;
                return true;
            }
            service = null;
            return false;
        }
    }
}
