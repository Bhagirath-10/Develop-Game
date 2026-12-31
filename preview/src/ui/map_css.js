// The look of the map page (plan 27, 9.3; package M2): the map fills the whole screen, its parts float over it.  Whatever can be tapped is 44 px or more.
const P = '.ui-panel[data-screen=map]', FL = 'background:rgba(28,20,12,0.9);border:1px solid rgba(243,208,138,0.55);border-radius:8px;color:#f8efdc;box-shadow:0 2px 8px rgba(0,0,0,0.35)';
export const MAP_CSS = `
${P}{padding:0;background:#d9c79e}
${P} .p-head{position:absolute;z-index:7;left:calc(8px + var(--safe-l, 0px));top:calc(8px + var(--safe-t, 0px));height:44px;gap:8px;padding:0;border:0;background:none;pointer-events:none}
${P} .p-head>*{pointer-events:auto}
${P} .p-back,.mp-more{height:44px;min-width:64px;padding:0 13px 0 9px;font:600 15px/1 var(--sans);${FL};cursor:pointer}
.mp-more{padding:0 13px}.mp-more.on{background:#e3a72f;color:#1b140d}
${P} .p-tabs{display:none;position:absolute;left:0;top:50px;width:296px;height:auto;overflow:visible;grid-template-columns:1fr 1fr;gap:4px;padding:6px;${FL}}
${P} .p-head.open .p-tabs{display:grid}
${P} .p-tab{height:44px;padding:0 10px;text-align:left;font:600 15px/1.1 var(--sans);color:#f8efdc;border-radius:6px;background:rgba(248,239,220,0.07);white-space:normal}
.ui-layer.hi ${P} .p-tab,.ui-layer.hi ${P} .p-back,.ui-layer.hi .mp-more{font-family:var(--deva);font-size:16px}
${P} .p-tab.on{background:rgba(227,167,47,0.3);color:#fff3d6}${P} .p-tab.on::after{display:none}
${P} .p-body.mp{position:absolute;inset:0;padding:0;display:block;overflow:hidden}
${P} .mp-host{position:absolute;inset:0;background:#d9c79e}
.map-canvas{cursor:grab}
.mp-plate{position:absolute;z-index:3;left:50%;transform:translateX(-50%);top:calc(8px + var(--safe-t, 0px));max-width:min(300px,calc(100% - 330px));padding:5px 14px 6px;text-align:center;pointer-events:none;${FL};background:rgba(28,20,12,0.78)}
.mp-plate b{display:block;font:700 16px/1.2 Georgia,"Noto Serif",serif;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.mp-plate small{display:block;font:500 13px/1.25 var(--sans);color:#ead9b4;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}.mp-plate small:empty{display:none}
.ui-layer.hi .mp-plate b,.ui-layer.hi .mp-card b{font-family:"Tiro Devanagari Hindi","Noto Serif Devanagari",var(--deva);font-size:17px}.ui-layer.hi .mp-plate small{font-family:var(--deva);font-size:14px}
${P} .mp-tools{z-index:3;right:calc(8px + var(--safe-r, 0px));top:calc(8px + var(--safe-t, 0px));gap:6px;align-items:stretch}
${P} .mp-tool{width:auto;min-width:52px;height:44px;padding:0 6px;font:700 24px/1 var(--sans);${FL}}
${P} .mp-tool.word{min-width:52px;padding:0 6px;font:600 15px/1 var(--sans)}.ui-layer.hi ${P} .mp-tool.word{font-family:var(--deva);font-size:15px}
${P} .mp-tool.focus,.mp-card button.focus,.mp-side button.focus{outline:3px solid #fff3c4;outline-offset:1px}
@media (pointer:coarse){${P} .mp-tool.focus,.mp-card button.focus,.mp-side button.focus{outline:none}}
.mp-goal{position:absolute;z-index:3;left:calc(8px + var(--safe-l, 0px));bottom:calc(8px + var(--safe-b, 0px) + var(--mp-low, 0px));display:flex;align-items:center;gap:9px;max-width:min(252px,40%);min-height:44px;padding:4px 12px 4px 7px;text-align:left;cursor:pointer;${FL}}
.mp-goal .ui-icon{flex:none}.mp-goal span{min-width:0}.mp-goal b{display:-webkit-box;-webkit-box-orient:vertical;-webkit-line-clamp:2;overflow:hidden;font:600 14px/1.2 var(--sans)}.mp-goal small{display:block;font:500 13px/1.25 var(--sans);color:#ffd36e}
.ui-layer.hi .mp-goal b,.ui-layer.hi .mp-goal small{font-family:var(--deva);font-size:14px}
${P} .mp-help{z-index:2;left:50%;right:auto;top:auto;transform:translateX(-50%);bottom:calc(10px + var(--safe-b, 0px) + var(--mp-low, 0px));max-width:min(270px,34%);padding:6px 10px;font-size:13px;line-height:1.35;text-align:center;white-space:normal;pointer-events:none;color:#f8efdc;border-radius:8px;background:rgba(28,20,12,0.78)}
.ui-layer.hi ${P} .mp-help{font-size:14px}
@media (max-width:760px){${P} .mp-help{bottom:calc(68px + var(--safe-b, 0px) + var(--mp-low, 0px))}}
${P} .p-head.open~.p-body .mp-help,${P} .p-body.mp.leg-on .mp-help,${P} .mp-help.off,.mp-host.carded .mp-help,.mp-host.carded .mp-goal{display:none}
.mp-card{left:50%;transform:translateX(-50%);bottom:calc(8px + var(--safe-b, 0px) + var(--mp-low, 0px));top:auto;box-sizing:border-box;width:max-content;min-width:min(300px,calc(100% - 16px));max-width:min(560px,calc(100% - 16px));padding:8px 8px 8px 12px;border-radius:10px;border-color:rgba(243,208,138,0.75);background:rgba(28,20,12,0.95)}
.mc-top{display:flex;align-items:center;gap:10px}.mc-pic{flex:none;line-height:0}.mc-t{flex:1 1 auto;min-width:96px}
.mp-card b{font-size:16px;line-height:1.2}.mp-card small{margin-top:2px;font-size:13px;line-height:1.3;color:#ead9b4}.ui-layer.hi .mp-card small{font-family:var(--deva);font-size:14px}.mp-card small.why{margin-top:6px;color:#ffc46b}
.mp-card-b{flex:none;margin:0;gap:6px}.mp-card-b button{flex:none;min-height:44px;min-width:64px;max-width:132px;padding:4px 11px;border-radius:7px;font:600 14px/1.15 var(--sans);cursor:pointer}.ui-layer.hi .mp-card-b button{font-family:var(--deva);font-size:15px}
.mc-x{flex:none;width:44px;height:44px;border:0;border-radius:7px;background:rgba(248,239,220,0.1);color:#f8efdc;font:600 17px/1 var(--sans);cursor:pointer}
.mc-list{display:grid;grid-template-columns:1fr 1fr;gap:4px;margin-top:6px;max-height:196px;overflow:auto}.mp-card.list{min-width:min(420px,calc(100% - 16px))}
.mc-row{display:flex;align-items:center;gap:8px;min-height:44px;padding:4px 8px;text-align:left;border:0;border-radius:7px;background:rgba(248,239,220,0.09);color:#f8efdc;font:600 14px/1.15 var(--sans);cursor:pointer}.mc-row span{flex:1;min-width:0}.mc-row .ui-icon{flex:none}.mc-row small{flex:none;margin:0!important}.ui-layer.hi .mc-row{font-family:var(--deva)}
${P} .mp-side{display:none;position:absolute;z-index:8;right:0;top:0;bottom:0;left:auto;width:min(290px,64%);box-sizing:border-box;padding:calc(8px + var(--safe-t, 0px)) calc(8px + var(--safe-r, 0px)) calc(12px + var(--safe-b, 0px)) 10px;overflow:auto;border:0;border-left:1px solid rgba(243,208,138,0.55);border-radius:0;background:#1f160e;box-shadow:-4px 0 18px rgba(0,0,0,0.45)}
${P} .p-body.mp.leg-on .mp-side{display:block;-webkit-mask-image:none;mask-image:none}
.mp-sh{display:flex;align-items:center;justify-content:space-between;margin-bottom:6px}.mp-sh b{font:700 18px/1.2 Georgia,"Noto Serif",serif;color:#fff3d6}.ui-layer.hi .mp-sh b{font-family:var(--deva)}
.mp-sw{display:grid;grid-template-columns:1fr 1fr;gap:6px}
.mp-sw button{display:flex;align-items:center;gap:8px;min-height:48px;padding:4px 8px;border:1px solid rgba(243,208,138,0.3);border-radius:8px;background:rgba(248,239,220,0.05);color:#cdbd9c;font:600 15px/1.1 var(--sans);text-align:left;cursor:pointer}.ui-layer.hi .mp-sw button{font-family:var(--deva)}
.mp-sw button .ui-icon{flex:none;opacity:0.45}.mp-sw button.on{background:rgba(227,167,47,0.24);border-color:#e3a72f;color:#fff3d6}.mp-sw button.on .ui-icon{opacity:1}
.mp-sw button i{margin-left:auto;font:700 16px/1 var(--sans);color:#ffd36e;visibility:hidden}.mp-sw button.on i{visibility:visible}
${P} .mp-side h4{margin:14px 0 4px;font:600 14px/1.3 var(--sans);letter-spacing:0;text-transform:none;color:#f3d08a}
${P} .mp-item{min-height:44px;padding:3px 6px;font-size:14px;gap:10px;border-radius:6px}${P} .mp-item .ui-icon{width:30px;height:30px}.ui-layer.hi ${P} .mp-item{font-family:var(--deva);font-size:15px}
`;
export function mapCss() {
  if (!MAP_CSS || document.getElementById('map-css')) return;
  const st = document.createElement('style'); st.id = 'map-css'; st.textContent = MAP_CSS; document.head.appendChild(st);
}
