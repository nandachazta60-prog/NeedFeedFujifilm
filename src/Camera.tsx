import { type CameraType, CameraView, useCameraPermissions } from 'expo-camera';
import { CameraType as PhoneCamera, launchCameraAsync } from 'expo-image-picker';
import { useEffect, useRef, useState } from 'react';
import { ActivityIndicator, BackHandler, Image, Linking, Platform, ScrollView, StyleSheet, Text, View } from 'react-native';
import { CAMERAS, shotEdit } from './cameras';
import { type Edit, type LensId, type Photo } from './edit';
import { LensRow } from './LensRow';
import * as storage from './storage';
import { C, F, R } from './theme';
import { Button, Icon, IconButton, Press } from './ui';

const TIMERS = [0, 3, 10];
const DARK = '#101412';

/** Memotret dengan kamera klasik. Efek dipasang setelah tombol rana ditekan, lalu foto masuk ke feed. */
export function Camera({ start, last, onShot, onGallery, onOpen, onClose }: {
  start?: string; last?: Photo; onShot: (shot: { uri: string; width: number; height: number }, edit: Edit) => Promise<void>;
  onGallery: (edit: Edit) => void; onOpen: (id: string) => void; onClose: () => void;
}) {
  const [permission, ask] = useCameraPermissions();
  const [cam, setCam] = useState(CAMERAS.find((c) => c.id === start) ?? CAMERAS[0]);
  const [flash, setFlash] = useState(cam.flash);
  const [stamp, setStamp] = useState(cam.stamp);
  const [lens, setLens] = useState<LensId>();
  const [facing, setFacing] = useState<CameraType>('back');
  const [timer, setTimer] = useState(0);
  const [left, setLeft] = useState(0);
  const [ready, setReady] = useState(false);
  const [busy, setBusy] = useState(false);
  const [broken, setBroken] = useState(false);
  const [error, setError] = useState('');
  const [area, setArea] = useState({ w: 0, h: 0 });
  const view = useRef<CameraView>(null);
  const live = useRef(true);

  useEffect(() => {
    live.current = true;
    const sub = BackHandler.addEventListener('hardwareBackPress', () => { onClose(); return true; });
    return () => { live.current = false; sub.remove(); };
  }, []);

  const pick = (c: (typeof CAMERAS)[number]) => { setCam(c); setFlash(c.flash); setStamp(c.stamp); };
  const edit = () => shotEdit(cam, stamp, lens);
  // Di web, halaman bisa dilarang memakai kamera langsung. Aplikasi kamera HP tetap bisa dibuka.
  const phone = Platform.OS === 'web' && (broken || (!!permission && !permission.granted));
  const shootWithPhone = async () => {
    if (busy) return;
    setError('');
    try {
      const r = await launchCameraAsync({ mediaTypes: ['images'], cameraType: facing === 'front' ? PhoneCamera.front : PhoneCamera.back });
      if (r.canceled) return;
      setBusy(true);
      await onShot(r.assets[0], edit());
      setError('Foto sudah masuk ke feed');
    } catch (e) {
      console.warn('Kamera HP:', e);
      setError('Foto gagal dibuka. Coba sekali lagi.');
    }
    setBusy(false);
  };
  const shoot = async () => {
    if (busy || !ready) return;
    setBusy(true); setError('');
    try {
      for (let n = timer; n > 0; n--) { setLeft(n); await new Promise((r) => setTimeout(r, 1000)); if (!live.current) return; }
      setLeft(0);
      const shot = await view.current!.takePictureAsync({ quality: 0.95, exif: false });
      await onShot(shot, edit());
    } catch (e) {
      console.warn('Kamera:', e);
      setError('Foto gagal diambil. Coba sekali lagi.');
    }
    if (live.current) { setLeft(0); setBusy(false); }
  };

  const w = Math.floor(Math.min(area.w, (area.h * 3) / 4));
  return (
    <View style={s.screen}>
      <View style={s.top}>
        <IconButton icon="x" label="Tutup kamera" color="#fff" onPress={onClose} />
        <View style={{ flexDirection: 'row' }}>
          {!phone && <>
            <IconButton icon={flash ? 'zap' : 'zap-off'} label={flash ? 'Matikan flash' : 'Nyalakan flash'} color={flash ? C.sun : '#fff'} onPress={() => setFlash(!flash)} />
            <Press accessibilityLabel={`Timer ${timer} detik`} onPress={() => setTimer(TIMERS[(TIMERS.indexOf(timer) + 1) % 3])} style={s.toggle}>
              <Icon name="clock" size={20} color={timer ? C.sun : '#fff'} />{timer > 0 && <Text style={[s.toggleText, { color: C.sun }]}>{timer}</Text>}
            </Press>
          </>}
          <Press accessibilityLabel="Cap tanggal" accessibilityState={{ selected: stamp }} onPress={() => setStamp(!stamp)} style={s.toggle}>
            <Icon name="calendar" size={20} color={stamp ? C.sun : '#fff'} />
          </Press>
          <IconButton icon="refresh-cw" label="Balik kamera" color="#fff" onPress={() => setFacing(facing === 'back' ? 'front' : 'back')} />
        </View>
      </View>

      <View style={s.stage} onLayout={(e) => setArea({ w: e.nativeEvent.layout.width, h: e.nativeEvent.layout.height })}>
        <View style={[s.finder, { width: w, height: (w * 4) / 3 }]}>
          {permission?.granted && !broken ? (
            <CameraView
              ref={view} style={StyleSheet.absoluteFill} facing={facing} flash={flash ? 'on' : 'off'} ratio="4:3" animateShutter
              onCameraReady={() => setReady(true)} onMountError={() => { setBroken(true); if (Platform.OS !== 'web') setError('Tutup aplikasi lain yang memakai kamera, lalu buka lagi layar ini.'); }}
            />
          ) : phone ? (
            <View style={s.ask}>
              <Text style={s.askText}>Potret dengan kamera HP, lalu KenKa memasang efek {cam.name}.</Text>
              <Button title="Buka kamera HP" icon="camera" kind="white" onPress={shootWithPhone} />
              {!broken && <Press onPress={async () => { if (!(await ask()).granted) setBroken(true); }} style={s.direct}><Text style={s.directText}>Coba kamera langsung</Text></Press>}
            </View>
          ) : permission && !broken && (
            <View style={s.ask}>
              <Text style={s.askText}>{permission.canAskAgain ? 'KenKa perlu izin kamera untuk memotret.' : 'Izin kamera ditolak. Nyalakan di pengaturan HP, atau pilih foto dari galeri.'}</Text>
              {permission.canAskAgain ? <Button title="Izinkan kamera" kind="white" onPress={ask} />
                : Platform.OS !== 'web' && <Button title="Buka pengaturan" kind="white" onPress={() => Linking.openSettings()} />}
            </View>
          )}
          {left > 0 && <Text style={s.count}>{left}</Text>}
        </View>
      </View>
      <Text style={s.message} accessibilityLiveRegion="polite" numberOfLines={1}>
        {busy && !left ? 'Mencuci foto' : error || 'Efek terlihat setelah memotret'}
      </Text>

      <LensRow value={lens} onChange={setLens} dark />
      <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ flexGrow: 0 }} contentContainerStyle={s.cams}>
        {CAMERAS.map((c) => (
          <Press key={c.id} accessibilityLabel={`Kamera ${c.name}`} accessibilityState={{ selected: c === cam }} onPress={() => pick(c)} style={s.cam}>
            <Image source={c.art} style={s.camArt} resizeMode="contain" />
            <View style={[s.camPill, c === cam && { backgroundColor: '#fff' }]}><Text style={[s.camName, c === cam && { color: C.ink }]} numberOfLines={1}>{c.name}</Text></View>
          </Press>
        ))}
      </ScrollView>

      <View style={s.bottom}>
        <View style={s.side}>
          {last && (
            <Press accessibilityLabel="Buka foto terakhir" disabled={busy} onPress={() => onOpen(last.id)}>
              <Image source={{ uri: storage.uri(last.thumb) }} style={s.last} />
            </Press>
          )}
        </View>
        <Press accessibilityLabel="Ambil foto" disabled={busy || (!phone && !ready)} onPress={phone ? shootWithPhone : shoot} style={s.shutter}>
          {busy ? <ActivityIndicator color={C.ink} /> : <View style={s.shutterIn} />}
        </Press>
        <View style={[s.side, { alignItems: 'flex-end' }]}>
          <Press accessibilityLabel="Pilih dari galeri" disabled={busy} onPress={() => onGallery(edit())} style={s.gallery}><Icon name="image" size={22} color="#fff" /></Press>
        </View>
      </View>
    </View>
  );
}

const s = StyleSheet.create({
  screen: { flex: 1, backgroundColor: DARK },
  top: { flexDirection: 'row', justifyContent: 'space-between', paddingHorizontal: 8, paddingVertical: 4 },
  toggle: { minWidth: 46, height: 46, flexDirection: 'row', gap: 4, alignItems: 'center', justifyContent: 'center' },
  toggleText: { fontFamily: F.bold, fontSize: 15 },
  stage: { flex: 1, marginHorizontal: 16, alignItems: 'center', justifyContent: 'center' },
  finder: { borderRadius: 24, overflow: 'hidden', backgroundColor: '#1F2623', alignItems: 'center', justifyContent: 'center' },
  ask: { padding: 24, gap: 16, alignItems: 'center' },
  askText: { fontFamily: F.text, fontSize: 16, lineHeight: 22, textAlign: 'center', color: '#fff' },
  direct: { height: 44, paddingHorizontal: 16, justifyContent: 'center' },
  directText: { fontFamily: F.bold, fontSize: 15, color: '#fff' },
  count: { fontFamily: F.title, fontSize: 96, color: '#fff' },
  message: { fontFamily: F.text, fontSize: 14, textAlign: 'center', color: '#B9C4BE', paddingVertical: 8, paddingHorizontal: 16 },
  cams: { gap: 4, paddingHorizontal: 12, paddingTop: 8 },
  cam: { width: 88, alignItems: 'center', gap: 2 },
  camArt: { width: 68, height: 59 },
  camPill: { paddingHorizontal: 8, height: 24, justifyContent: 'center', borderRadius: R.full },
  camName: { fontFamily: F.bold, fontSize: 13, color: '#fff' },
  bottom: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 24, paddingTop: 8, paddingBottom: 12 },
  side: { flex: 1 },
  last: { width: 48, height: 48, borderRadius: 14, backgroundColor: '#1F2623' },
  gallery: { width: 48, height: 48, borderRadius: 24, alignItems: 'center', justifyContent: 'center', backgroundColor: '#2A332F' },
  shutter: { width: 72, height: 72, borderRadius: 36, padding: 5, backgroundColor: '#fff', justifyContent: 'center' },
  shutterIn: { flex: 1, borderRadius: 31, borderWidth: 3, borderColor: DARK, backgroundColor: C.petal },
});
