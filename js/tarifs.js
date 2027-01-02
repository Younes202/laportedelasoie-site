// Tarifs utilisés par le simulateur de devis.
//
// Tous les montants sont en dollars américains (USD). Remplacez null par votre tarif, par exemple : lclParM3: 1200
// Tant qu'une valeur reste à null, le devis affiche « À confirmer » et aucun prix n'est inventé.

export const tarifs = {
  lclParM3: null, // groupage maritime, prix par m³
  fcl20: null, // conteneur complet 20 pieds
  fcl40: null, // conteneur complet 40 pieds
  aerienParKg: null, // fret aérien, prix par kg taxable
  commissionPourcent: null, // commission de sourcing, en % de la marchandise (exemple : 5)
  inspection: null // inspection vidéo, forfait par commande
};

// Coordonnées et numéros légaux, utilisés sur tout le site et sur le devis.
// Laissez ice, rc et capital à '' tant que vous ne les avez pas : rien ne s'affiche.
export const societe = {
  email: 'stafoux321@gmail.com', // à remplacer par contact@laportedelasoie.casa dès que cette boîte existe
  adresse: 'Résidence El Hakim, 9 Rue Sayrafi, Lot 5, Av. 2 Mars, Casablanca 20490, Maroc',
  fiche: 'https://g.page/r/CTCMBykRGzhNEAE',
  ice: '',
  rc: '',
  capital: ''
};
