using System;
using System.Collections.Generic;
using Rathayuga.Core;
using Xunit;

namespace Rathayuga.Tests.Core
{
    public class EventBusTests
    {
        private readonly struct NpcHurt
        {
            public readonly string Npc;
            public NpcHurt(string npc) => Npc = npc;
        }

        private sealed class AreaEntered
        {
            public string Area;
        }

        [Fact]
        public void Publish_ReachesSubscribersOfThatTypeOnly()
        {
            var bus = new EventBus();
            var hurt = new List<string>();
            var areas = new List<string>();
            bus.Subscribe<NpcHurt>(e => hurt.Add(e.Npc));
            bus.Subscribe<AreaEntered>(e => areas.Add(e.Area));

            bus.Publish(new NpcHurt("arjuna"));
            bus.Publish(new AreaEntered { Area = "school_of_arms" });

            Assert.Equal(new[] { "arjuna" }, hurt);
            Assert.Equal(new[] { "school_of_arms" }, areas);
        }

        [Fact]
        public void Publish_IsSynchronous_AndInSubscribeOrder()
        {
            var bus = new EventBus();
            var order = new List<int>();
            bus.Subscribe<NpcHurt>(_ => order.Add(1));
            bus.Subscribe<NpcHurt>(_ => order.Add(2));
            bus.Publish(new NpcHurt("x"));
            Assert.Equal(new[] { 1, 2 }, order); // done before Publish returns
        }

        [Fact]
        public void Publish_WithNoSubscribers_DoesNothing()
        {
            new EventBus().Publish(new NpcHurt("nobody"));
        }

        [Fact]
        public void DisposeToken_Unsubscribes()
        {
            var bus = new EventBus();
            int n = 0;
            IDisposable token = bus.Subscribe<NpcHurt>(_ => n++);
            bus.Publish(new NpcHurt("a"));
            token.Dispose();
            token.Dispose(); // twice is fine
            bus.Publish(new NpcHurt("b"));
            Assert.Equal(1, n);
            Assert.Equal(0, bus.CountHandlers<NpcHurt>());
        }

        [Fact]
        public void Unsubscribe_ByHandler()
        {
            var bus = new EventBus();
            int n = 0;
            Action<NpcHurt> h = _ => n++;
            bus.Subscribe(h);
            Assert.True(bus.Unsubscribe(h));
            Assert.False(bus.Unsubscribe(h));
            bus.Publish(new NpcHurt("a"));
            Assert.Equal(0, n);
        }

        [Fact]
        public void UnsubscribeDuringPublish_StopsLaterHandlersInThatPublish()
        {
            var bus = new EventBus();
            var calls = new List<string>();
            IDisposable second = null;
            bus.Subscribe<NpcHurt>(_ => { calls.Add("first"); second.Dispose(); });
            second = bus.Subscribe<NpcHurt>(_ => calls.Add("second"));
            bus.Publish(new NpcHurt("a"));
            Assert.Equal(new[] { "first" }, calls);
        }

        [Fact]
        public void SubscribeDuringPublish_StartsFromTheNextPublish()
        {
            var bus = new EventBus();
            int late = 0;
            bool added = false;
            bus.Subscribe<NpcHurt>(_ =>
            {
                if (!added) { added = true; bus.Subscribe<NpcHurt>(__ => late++); }
            });
            bus.Publish(new NpcHurt("a"));
            Assert.Equal(0, late);
            bus.Publish(new NpcHurt("b"));
            Assert.Equal(1, late);
        }

        [Fact]
        public void PublishInsideHandler_Works()
        {
            var bus = new EventBus();
            var got = new List<string>();
            bus.Subscribe<NpcHurt>(e => bus.Publish(new AreaEntered { Area = "after_" + e.Npc }));
            bus.Subscribe<AreaEntered>(e => got.Add(e.Area));
            bus.Publish(new NpcHurt("bhima"));
            Assert.Equal(new[] { "after_bhima" }, got);
        }

        [Fact]
        public void HandlerError_OthersStillRun_ThenThrows()
        {
            var bus = new EventBus();
            int ran = 0;
            bus.Subscribe<NpcHurt>(_ => throw new InvalidOperationException("boom"));
            bus.Subscribe<NpcHurt>(_ => ran++);
            var ex = Assert.Throws<EventHandlerException>(() => bus.Publish(new NpcHurt("a")));
            Assert.IsType<InvalidOperationException>(ex.InnerException);
            Assert.Equal(1, ran);
        }

        [Fact]
        public void HandlerError_GoesToErrorSinkWhenSet()
        {
            var bus = new EventBus();
            var errors = new List<Exception>();
            bus.ErrorSink = errors.Add;
            int ran = 0;
            bus.Subscribe<NpcHurt>(_ => throw new InvalidOperationException("boom"));
            bus.Subscribe<NpcHurt>(_ => ran++);
            bus.Publish(new NpcHurt("a"));
            Assert.Single(errors);
            Assert.Equal(1, ran);
        }

        [Fact]
        public void Clear_RemovesEverything()
        {
            var bus = new EventBus();
            int n = 0;
            IDisposable t = bus.Subscribe<NpcHurt>(_ => n++);
            bus.Clear();
            bus.Publish(new NpcHurt("a"));
            t.Dispose();
            Assert.Equal(0, n);
        }
    }
}
