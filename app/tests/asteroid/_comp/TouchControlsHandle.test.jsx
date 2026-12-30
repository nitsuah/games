import fs from 'fs';
import path from 'path';

// next/dynamic in the pages router consumes `ref` (its handle is only `retry`), so a
// ref on the dynamically loaded game never reaches it and every touch control throws.
describe('Asteroid touch controls handle', () => {
  const read = (file) => fs.readFileSync(path.join(__dirname, '../../..', file), 'utf8');

  it('is passed to the dynamically loaded game as controlsRef, not ref', () => {
    expect(read('pages/asteroid.jsx')).toContain('controlsRef={gameRef}');
    expect(read('pages/asteroid.jsx')).not.toContain('ref={gameRef}');
    expect(read('lib/asteroid/_comp/Game/Game.jsx')).toContain('useTouchInput(props.controlsRef)');
  });

  it('listens for the event the on-screen RELOAD button sends', () => {
    expect(read('lib/asteroid/_comp/Game/Game.jsx')).toContain("addEventListener('touchReload'");
  });
});
