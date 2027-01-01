// What the player chose for all towns.
import { MUSIC } from '../data/music';
import { MIX } from '../data/sounds';
import { storage } from './game';
import { setMusicVolume, setSoundOn, setVolume } from './sound';

export const settings = { sound: true, volume: MIX.volume, music: MUSIC.volume, sawPhoneMessage: false };

export function readSettings() {
  const saved = storage.getJson<Partial<typeof settings>>('settings');
  settings.sawPhoneMessage = saved?.sawPhoneMessage === true;
  if (typeof saved?.sound === 'boolean') settings.sound = saved.sound;
  if (typeof saved?.volume === 'number') settings.volume = Math.min(1, Math.max(0, saved.volume));
  if (typeof saved?.music === 'number') settings.music = Math.min(1, Math.max(0, saved.music));
  tellSound();
}
export function changeSettings(change: Partial<typeof settings>) {
  Object.assign(settings, change);
  storage.set('settings', JSON.stringify(settings));
  tellSound();
}
function tellSound() {
  setSoundOn(settings.sound);
  setVolume(settings.volume);
  setMusicVolume(settings.music);
}
