// The words of the controller (src/ui/padmode.js, padnav.js): short, English and Hindi.
export const PADW = {
  en: { pad_on: 'Controller on', choose: 'Choose', back: 'Back', close: 'Close', mark: 'Mark', me: 'Me', zoom: 'Zoom', move: 'Move' },
  hi: { pad_on: 'कंट्रोलर चालू', choose: 'चुनें', back: 'वापस', close: 'बंद', mark: 'चिह्न', me: 'मैं', zoom: 'ज़ूम', move: 'सरकाएँ' },
};
export const padw = (lang, k) => (PADW[lang] && PADW[lang][k]) || PADW.en[k] || k;
