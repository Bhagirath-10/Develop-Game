using System;

namespace Rathayuga.Core
{
    /// <summary>
    /// The game's random number generator: xorshift64* seeded through splitmix64.
    /// It gives the same numbers for the same seed on every platform (PC, Android, iOS, dotnet),
    /// which System.Random does not promise.
    /// </summary>
    public sealed class SeededRandom : IRandom
    {
        private ulong _state;

        public ulong Seed { get; }

        public SeededRandom(ulong seed)
        {
            Seed = seed;
            // splitmix64 step: spreads the bits so seeds 1, 2, 3 give very different streams.
            ulong z = seed + 0x9E3779B97F4A7C15UL;
            z = (z ^ (z >> 30)) * 0xBF58476D1CE4E5B9UL;
            z = (z ^ (z >> 27)) * 0x94D049BB133111EBUL;
            z ^= z >> 31;
            _state = z == 0 ? 0x2545F4914F6CDD1DUL : z; // xorshift must never hold 0
        }

        /// <summary>A new generator made from this one (for example one per NPC), still repeatable.</summary>
        public SeededRandom Fork() => new SeededRandom(NextULong());

        /// <summary>The next raw 64-bit number.</summary>
        public ulong NextULong()
        {
            _state ^= _state >> 12;
            _state ^= _state << 25;
            _state ^= _state >> 27;
            return _state * 0x2545F4914F6CDD1DUL;
        }

        public double NextDouble()
        {
            // Top 53 bits -> [0, 1).
            return (NextULong() >> 11) * (1.0 / 9007199254740992.0);
        }

        public int Range(int minInclusive, int maxExclusive)
        {
            if (maxExclusive <= minInclusive)
                throw new ArgumentException("maxExclusive must be bigger than minInclusive.");
            ulong span = (ulong)((long)maxExclusive - minInclusive);
            // Reject the top part that would make small numbers more likely.
            ulong limit = ulong.MaxValue - ulong.MaxValue % span;
            ulong r;
            do { r = NextULong(); } while (r >= limit);
            return (int)((long)minInclusive + (long)(r % span));
        }

        public double Range(double min, double max) => min + (max - min) * NextDouble();

        public bool Chance(double probability)
        {
            if (probability <= 0) return false;
            if (probability >= 1) return true;
            return NextDouble() < probability;
        }
    }
}
