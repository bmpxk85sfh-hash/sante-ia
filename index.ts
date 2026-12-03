import { registerRootComponent } from 'expo';

import Root from './src/Root';

// Root charge App.tsx derrière un filet de sécurité : une erreur au démarrage
// s'affiche à l'écran au lieu de fermer l'app.
registerRootComponent(Root);
