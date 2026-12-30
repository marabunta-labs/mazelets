import { useCallback, useState } from 'react'

const en = {
  tagline: 'Printable mazes with the shape of your drawing.',
  language: 'Language',
  stepShape: 'Shape', stepLevel: 'Difficulty', stepEnds: 'Characters', stepPrint: 'Print',
  classic: 'Classic shapes', page: 'Whole page', squareShape: 'Square', round: 'Round',
  drawings: 'Drawings', heart: 'Heart', star: 'Star', cat: 'Cat', fish: 'Fish', butterfly: 'Butterfly', rocket: 'Rocket', dino: 'Dinosaur', tree: 'Fir tree', house: 'House',
  upload: 'Use my own drawing', uploadSub: 'or drop it here. A plain background works best.',
  privacy: 'Your pictures are not uploaded: everything happens in your browser.',
  tolerance: 'Background to remove', gap: 'Close gaps in the outline',
  ownHint: 'If the maze spills out of the drawing or misses parts of it, move these two.',
  backdrop: 'Drawing showing behind',
  next: 'Next',
  level: 'Level', easy: 'Easy', medium: 'Medium', hard: 'Hard', expert: 'Expert',
  size: 'Paths across', branching: 'Dead ends', few: 'few and long', many: 'many and short',
  cells: 'Cells', cellSquare: 'Square', cellHex: 'Hexagon', cellTriangle: 'Triangle',
  wall: 'Wall thickness', color: 'Wall colour',
  pathMm: 'Paths {mm} mm wide on paper.', pathThin: 'Too narrow to follow with a pencil: lower the difficulty or use a bigger page.',
  pairs: 'Ready-made pairs', start: 'Start', goal: 'Goal',
  emoji: 'Emoji', picture: 'Picture', arrow: 'Arrow', star2: 'Star',
  markSize: 'Character size', middle: 'Goal in the middle',
  dragHint: 'Drag the start or the goal around the maze to move them.', auto: 'Choose the places for me',
  title: 'Title', text: 'Text', textEg: 'Help the rabbit find the carrot',
  paper: 'Paper', a4: 'A4', a5: 'A5', letter: 'Letter', square: 'Square book (8.5 × 8.5 in)',
  portrait: 'Portrait', landscape: 'Landscape', orientation: 'Orientation', margin: 'Margin',
  withSolution: 'Include the solution', solutionHint: 'PDF: on a second page. PNG and SVG: in a second file.',
  pdf: 'Download PDF', png: 'PNG', svg: 'SVG', working: 'Preparing the file…', exportErr: 'The file could not be created.',
  again: 'Another maze', showSolution: 'Show solution',
  readErr: 'That picture could not be read.',
  noShape: 'The drawing cannot be told from its background. Try “Background to remove” or a picture with a plain background.',
  tooFew: 'There is not enough room for a maze: raise the paths across.',
  style: 'Walls made of', line: 'Line', brick: 'Bricks', mountain: 'Mountains', crack: 'Cracks', plant: 'Plants', collect: 'Things to collect', avoid: 'Monsters to avoid', howMany: 'How many', thingsHint: 'What you collect goes on the right way, and the monsters on the wrong ones. You can drag them to any place in the maze.', spread: 'Spread them again', blocked: 'A monster is blocking the right way.', paint: 'Draw or paint the shape', paintHint: 'Paint the whole shape or just its outline: the maze fills the inside.', brush: 'Brush', eraser: 'Eraser', brushSize: 'Brush size', brushColor: 'Brush colour', undo: 'Undo', clear: 'Clear', cancel: 'Cancel', done: 'Make the maze',
  kofiText: 'Buy me a coffee', privacyLink: 'Privacy', moreTab: 'More games',
}

export type Key = keyof typeof en
type Dict = Record<Key, string>

const es: Dict = {
  tagline: 'Laberintos para imprimir con la forma de tu dibujo.',
  language: 'Idioma',
  stepShape: 'Forma', stepLevel: 'Dificultad', stepEnds: 'Personajes', stepPrint: 'Imprimir',
  classic: 'Formas clásicas', page: 'Toda la hoja', squareShape: 'Cuadrado', round: 'Redondo',
  drawings: 'Dibujos', heart: 'Corazón', star: 'Estrella', cat: 'Gato', fish: 'Pez', butterfly: 'Mariposa', rocket: 'Cohete', dino: 'Dinosaurio', tree: 'Abeto', house: 'Casa',
  upload: 'Usar mi dibujo', uploadSub: 'o arrástralo aquí. Mejor con el fondo liso.',
  privacy: 'Tus imágenes no se suben a ningún sitio: todo ocurre en tu navegador.',
  tolerance: 'Fondo que se quita', gap: 'Cerrar huecos del contorno',
  ownHint: 'Si el laberinto se sale del dibujo o le faltan partes, mueve estos dos.',
  backdrop: 'Dibujo visible detrás',
  next: 'Siguiente',
  level: 'Nivel', easy: 'Fácil', medium: 'Medio', hard: 'Difícil', expert: 'Experto',
  size: 'Caminos a lo ancho', branching: 'Callejones sin salida', few: 'pocos y largos', many: 'muchos y cortos',
  cells: 'Casillas', cellSquare: 'Cuadrado', cellHex: 'Hexágono', cellTriangle: 'Triángulo',
  wall: 'Grosor de las paredes', color: 'Color de las paredes',
  pathMm: 'Caminos de {mm} mm de ancho en papel.', pathThin: 'Demasiado estrechos para seguirlos con un lápiz: baja la dificultad o usa una hoja más grande.',
  pairs: 'Parejas preparadas', start: 'Salida', goal: 'Meta',
  emoji: 'Emoji', picture: 'Imagen', arrow: 'Flecha', star2: 'Estrella',
  markSize: 'Tamaño de los personajes', middle: 'Meta en el centro',
  dragHint: 'Arrastra la salida o la meta alrededor del laberinto para moverlas.', auto: 'Elegir los sitios por mí',
  title: 'Título', text: 'Texto', textEg: 'Ayuda al conejo a encontrar la zanahoria',
  paper: 'Papel', a4: 'A4', a5: 'A5', letter: 'Carta', square: 'Libro cuadrado (21,6 × 21,6 cm)',
  portrait: 'Vertical', landscape: 'Horizontal', orientation: 'Orientación', margin: 'Margen',
  withSolution: 'Incluir la solución', solutionHint: 'PDF: en una segunda página. PNG y SVG: en un segundo archivo.',
  pdf: 'Descargar PDF', png: 'PNG', svg: 'SVG', working: 'Preparando el archivo…', exportErr: 'No se pudo crear el archivo.',
  again: 'Otro laberinto', showSolution: 'Ver la solución',
  readErr: 'No se pudo leer esa imagen.',
  noShape: 'El dibujo no se distingue del fondo. Prueba con «Fondo que se quita» o con una imagen de fondo liso.',
  tooFew: 'No cabe un laberinto: sube los caminos a lo ancho.',
  style: 'Paredes de', line: 'Línea', brick: 'Ladrillos', mountain: 'Montañas', crack: 'Grietas', plant: 'Plantas', collect: 'Cosas que recoger', avoid: 'Monstruos que evitar', howMany: 'Cuántos', thingsHint: 'Lo que se recoge está en el camino bueno, y los monstruos en los malos. Puedes arrastrarlos a cualquier sitio del laberinto.', spread: 'Repartir de nuevo', blocked: 'Un monstruo corta el camino bueno.', paint: 'Dibujar o pintar la forma', paintHint: 'Pinta la forma entera o solo el contorno: el laberinto rellena el interior.', brush: 'Pincel', eraser: 'Goma', brushSize: 'Tamaño del pincel', brushColor: 'Color del pincel', undo: 'Deshacer', clear: 'Borrar todo', cancel: 'Cancelar', done: 'Hacer el laberinto',
  kofiText: 'Invítame a un café', privacyLink: 'Privacidad', moreTab: 'Más juegos',
}

const fr: Dict = {
  tagline: 'Des labyrinthes à imprimer qui prennent la forme de ton dessin.',
  language: 'Langue',
  stepShape: 'Forme', stepLevel: 'Difficulté', stepEnds: 'Personnages', stepPrint: 'Imprimer',
  classic: 'Formes classiques', page: 'Toute la page', squareShape: 'Carré', round: 'Rond',
  drawings: 'Dessins', heart: 'Cœur', star: 'Étoile', cat: 'Chat', fish: 'Poisson', butterfly: 'Papillon', rocket: 'Fusée', dino: 'Dinosaure', tree: 'Sapin', house: 'Maison',
  upload: 'Utiliser mon dessin', uploadSub: 'ou dépose-le ici. Un fond uni marche mieux.',
  privacy: 'Tes images ne sont envoyées nulle part : tout se passe dans ton navigateur.',
  tolerance: 'Fond à enlever', gap: 'Fermer les trous du contour',
  ownHint: 'Si le labyrinthe déborde du dessin ou en oublie une partie, bouge ces deux réglages.',
  backdrop: 'Dessin visible derrière',
  next: 'Suivant',
  level: 'Niveau', easy: 'Facile', medium: 'Moyen', hard: 'Difficile', expert: 'Expert',
  size: 'Chemins en largeur', branching: 'Impasses', few: 'peu et longues', many: 'beaucoup et courtes',
  cells: 'Cases', cellSquare: 'Carré', cellHex: 'Hexagone', cellTriangle: 'Triangle',
  wall: 'Épaisseur des murs', color: 'Couleur des murs',
  pathMm: 'Chemins de {mm} mm de large sur le papier.', pathThin: 'Trop étroits pour les suivre au crayon : baisse la difficulté ou choisis une page plus grande.',
  pairs: 'Paires toutes prêtes', start: 'Départ', goal: 'Arrivée',
  emoji: 'Emoji', picture: 'Image', arrow: 'Flèche', star2: 'Étoile',
  markSize: 'Taille des personnages', middle: 'Arrivée au centre',
  dragHint: 'Fais glisser le départ ou l’arrivée autour du labyrinthe pour les déplacer.', auto: 'Choisir les places pour moi',
  title: 'Titre', text: 'Texte', textEg: 'Aide le lapin à trouver la carotte',
  paper: 'Papier', a4: 'A4', a5: 'A5', letter: 'Letter', square: 'Livre carré (21,6 × 21,6 cm)',
  portrait: 'Portrait', landscape: 'Paysage', orientation: 'Orientation', margin: 'Marge',
  withSolution: 'Inclure la solution', solutionHint: 'PDF : sur une deuxième page. PNG et SVG : dans un deuxième fichier.',
  pdf: 'Télécharger le PDF', png: 'PNG', svg: 'SVG', working: 'Préparation du fichier…', exportErr: 'Le fichier n’a pas pu être créé.',
  again: 'Un autre labyrinthe', showSolution: 'Voir la solution',
  readErr: 'Impossible de lire cette image.',
  noShape: 'Le dessin ne se distingue pas du fond. Essaie « Fond à enlever » ou une image sur fond uni.',
  tooFew: 'Pas assez de place pour un labyrinthe : augmente les chemins en largeur.',
  style: 'Murs en', line: 'Ligne', brick: 'Briques', mountain: 'Montagnes', crack: 'Fissures', plant: 'Plantes', collect: 'Choses à ramasser', avoid: 'Monstres à éviter', howMany: 'Combien', thingsHint: 'Ce qu’on ramasse est sur le bon chemin, et les monstres sur les mauvais. Tu peux les faire glisser n’importe où dans le labyrinthe.', spread: 'Répartir à nouveau', blocked: 'Un monstre bloque le bon chemin.', paint: 'Dessiner ou peindre la forme', paintHint: 'Peins toute la forme ou seulement son contour : le labyrinthe remplit l’intérieur.', brush: 'Pinceau', eraser: 'Gomme', brushSize: 'Taille du pinceau', brushColor: 'Couleur du pinceau', undo: 'Annuler', clear: 'Tout effacer', cancel: 'Fermer', done: 'Faire le labyrinthe',
  kofiText: 'Offre-moi un café', privacyLink: 'Confidentialité', moreTab: 'Plus de jeux',
}

const de: Dict = {
  tagline: 'Labyrinthe zum Ausdrucken in der Form deiner Zeichnung.',
  language: 'Sprache',
  stepShape: 'Form', stepLevel: 'Schwierigkeit', stepEnds: 'Figuren', stepPrint: 'Drucken',
  classic: 'Klassische Formen', page: 'Ganze Seite', squareShape: 'Quadrat', round: 'Rund',
  drawings: 'Zeichnungen', heart: 'Herz', star: 'Stern', cat: 'Katze', fish: 'Fisch', butterfly: 'Schmetterling', rocket: 'Rakete', dino: 'Dinosaurier', tree: 'Tanne', house: 'Haus',
  upload: 'Eigene Zeichnung verwenden', uploadSub: 'oder hierher ziehen. Am besten mit einfarbigem Hintergrund.',
  privacy: 'Deine Bilder werden nicht hochgeladen: Alles passiert in deinem Browser.',
  tolerance: 'Hintergrund entfernen', gap: 'Lücken im Umriss schließen',
  ownHint: 'Wenn das Labyrinth über die Zeichnung hinausgeht oder Teile fehlen, verschiebe diese beiden Regler.',
  backdrop: 'Zeichnung im Hintergrund',
  next: 'Weiter',
  level: 'Stufe', easy: 'Leicht', medium: 'Mittel', hard: 'Schwer', expert: 'Experte',
  size: 'Wege nebeneinander', branching: 'Sackgassen', few: 'wenige, lange', many: 'viele, kurze',
  cells: 'Zellen', cellSquare: 'Quadrat', cellHex: 'Sechseck', cellTriangle: 'Dreieck',
  wall: 'Wandstärke', color: 'Wandfarbe',
  pathMm: 'Wege sind auf Papier {mm} mm breit.', pathThin: 'Zu schmal für einen Stift: Wähle eine leichtere Stufe oder eine größere Seite.',
  pairs: 'Fertige Paare', start: 'Start', goal: 'Ziel',
  emoji: 'Emoji', picture: 'Bild', arrow: 'Pfeil', star2: 'Stern',
  markSize: 'Größe der Figuren', middle: 'Ziel in der Mitte',
  dragHint: 'Ziehe Start oder Ziel um das Labyrinth, um sie zu verschieben.', auto: 'Plätze automatisch wählen',
  title: 'Titel', text: 'Text', textEg: 'Hilf dem Hasen, die Karotte zu finden',
  paper: 'Papier', a4: 'A4', a5: 'A5', letter: 'Letter', square: 'Quadratisches Buch (21,6 × 21,6 cm)',
  portrait: 'Hochformat', landscape: 'Querformat', orientation: 'Ausrichtung', margin: 'Rand',
  withSolution: 'Lösung beifügen', solutionHint: 'PDF: auf einer zweiten Seite. PNG und SVG: in einer zweiten Datei.',
  pdf: 'PDF herunterladen', png: 'PNG', svg: 'SVG', working: 'Datei wird vorbereitet…', exportErr: 'Die Datei konnte nicht erstellt werden.',
  again: 'Neues Labyrinth', showSolution: 'Lösung zeigen',
  readErr: 'Dieses Bild konnte nicht gelesen werden.',
  noShape: 'Die Zeichnung hebt sich nicht vom Hintergrund ab. Probiere „Hintergrund entfernen“ oder ein Bild mit einfarbigem Hintergrund.',
  tooFew: 'Zu wenig Platz für ein Labyrinth: Erhöhe die Wege nebeneinander.',
  style: 'Wände aus', line: 'Linie', brick: 'Ziegel', mountain: 'Berge', crack: 'Risse', plant: 'Pflanzen', collect: 'Dinge zum Einsammeln', avoid: 'Monster zum Ausweichen', howMany: 'Wie viele', thingsHint: 'Was man einsammelt, liegt auf dem richtigen Weg, die Monster auf den falschen. Du kannst alles an jede Stelle im Labyrinth ziehen.', spread: 'Neu verteilen', blocked: 'Ein Monster versperrt den richtigen Weg.', paint: 'Form zeichnen oder malen', paintHint: 'Male die ganze Form oder nur ihren Umriss: Das Labyrinth füllt das Innere.', brush: 'Pinsel', eraser: 'Radierer', brushSize: 'Pinselgröße', brushColor: 'Pinselfarbe', undo: 'Rückgängig', clear: 'Alles löschen', cancel: 'Abbrechen', done: 'Labyrinth erstellen',
  kofiText: 'Spendier mir einen Kaffee', privacyLink: 'Datenschutz', moreTab: 'Mehr Spiele',
}

const pt: Dict = {
  tagline: 'Labirintos para imprimir com a forma do teu desenho.',
  language: 'Idioma',
  stepShape: 'Forma', stepLevel: 'Dificuldade', stepEnds: 'Personagens', stepPrint: 'Imprimir',
  classic: 'Formas clássicas', page: 'Folha inteira', squareShape: 'Quadrado', round: 'Redondo',
  drawings: 'Desenhos', heart: 'Coração', star: 'Estrela', cat: 'Gato', fish: 'Peixe', butterfly: 'Borboleta', rocket: 'Foguetão', dino: 'Dinossauro', tree: 'Pinheiro', house: 'Casa',
  upload: 'Usar o meu desenho', uploadSub: 'ou arrasta-o para aqui. Melhor com o fundo liso.',
  privacy: 'As tuas imagens não são enviadas para lado nenhum: tudo acontece no teu navegador.',
  tolerance: 'Fundo a remover', gap: 'Fechar falhas do contorno',
  ownHint: 'Se o labirinto sai do desenho ou lhe faltam partes, mexe nestes dois.',
  backdrop: 'Desenho visível atrás',
  next: 'Seguinte',
  level: 'Nível', easy: 'Fácil', medium: 'Médio', hard: 'Difícil', expert: 'Perito',
  size: 'Caminhos na largura', branching: 'Becos sem saída', few: 'poucos e longos', many: 'muitos e curtos',
  cells: 'Células', cellSquare: 'Quadrado', cellHex: 'Hexágono', cellTriangle: 'Triângulo',
  wall: 'Espessura das paredes', color: 'Cor das paredes',
  pathMm: 'Caminhos com {mm} mm de largura no papel.', pathThin: 'Demasiado estreitos para seguir com um lápis: baixa a dificuldade ou usa uma folha maior.',
  pairs: 'Pares prontos', start: 'Partida', goal: 'Chegada',
  emoji: 'Emoji', picture: 'Imagem', arrow: 'Seta', star2: 'Estrela',
  markSize: 'Tamanho das personagens', middle: 'Chegada no centro',
  dragHint: 'Arrasta a partida ou a chegada à volta do labirinto para as mover.', auto: 'Escolher os lugares por mim',
  title: 'Título', text: 'Texto', textEg: 'Ajuda o coelho a encontrar a cenoura',
  paper: 'Papel', a4: 'A4', a5: 'A5', letter: 'Letter', square: 'Livro quadrado (21,6 × 21,6 cm)',
  portrait: 'Vertical', landscape: 'Horizontal', orientation: 'Orientação', margin: 'Margem',
  withSolution: 'Incluir a solução', solutionHint: 'PDF: numa segunda página. PNG e SVG: num segundo ficheiro.',
  pdf: 'Descarregar PDF', png: 'PNG', svg: 'SVG', working: 'A preparar o ficheiro…', exportErr: 'Não foi possível criar o ficheiro.',
  again: 'Outro labirinto', showSolution: 'Ver a solução',
  readErr: 'Não foi possível ler essa imagem.',
  noShape: 'O desenho não se distingue do fundo. Experimenta «Fundo a remover» ou uma imagem com fundo liso.',
  tooFew: 'Não cabe um labirinto: aumenta os caminhos na largura.',
  style: 'Paredes de', line: 'Linha', brick: 'Tijolos', mountain: 'Montanhas', crack: 'Fendas', plant: 'Plantas', collect: 'Coisas para apanhar', avoid: 'Monstros a evitar', howMany: 'Quantos', thingsHint: 'O que se apanha está no caminho certo, e os monstros nos errados. Podes arrastá-los para qualquer sítio do labirinto.', spread: 'Espalhar de novo', blocked: 'Um monstro corta o caminho certo.', paint: 'Desenhar ou pintar a forma', paintHint: 'Pinta a forma inteira ou só o contorno: o labirinto preenche o interior.', brush: 'Pincel', eraser: 'Borracha', brushSize: 'Tamanho do pincel', brushColor: 'Cor do pincel', undo: 'Desfazer', clear: 'Apagar tudo', cancel: 'Cancelar', done: 'Fazer o labirinto',
  kofiText: 'Paga-me um café', privacyLink: 'Privacidade', moreTab: 'Mais jogos',
}

export const LANGS = { en: 'English', es: 'Español', fr: 'Français', de: 'Deutsch', pt: 'Português' } as const
export type Lang = keyof typeof LANGS
const DICTS: Record<Lang, Dict> = { en, es, fr, de, pt }
const STORE = 'mazelets.lang'

function initial(): Lang {
  const q = new URLSearchParams(location.search).get('lang') ?? localStorage.getItem(STORE) ?? navigator.language.slice(0, 2)
  return q in DICTS ? (q as Lang) : 'en'
}

export type T = (k: Key, vars?: Record<string, string | number>) => string

export function useI18n() {
  const [lang, set] = useState<Lang>(() => { const l = initial(); document.documentElement.lang = l; return l })
  const setLang = useCallback((l: Lang) => { localStorage.setItem(STORE, l); document.documentElement.lang = l; set(l) }, [])
  const t: T = useCallback((k, vars) => DICTS[lang][k].replace(/\{(\w+)\}/g, (_, v) => String(vars?.[v] ?? '')), [lang])
  return { lang, setLang, t }
}
