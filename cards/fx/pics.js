// Made by tools/cards/fxpics.py: the only card pictures an effect page opens; any other name gives the page its own picture
const cardPic = (a, own) => ['card_DS.webp', 'card_fin_LP.webp', 'card_fin_SS2.webp', 'card_pu.webp', 'card_r1.webp', 'card_r2.webp', 'card_r3.webp'].includes(a) ? a : a === 'own' && mine() || own;
// ?a=own is the person's own card: the page of the app that opened this frame made it (GymCards.effectOn). A page from another site cannot be read here
const mine = () => { try { const u = parent.GymCards.shot; return /^blob:/.test(u) ? u : ''; } catch (_) { return ''; } };
