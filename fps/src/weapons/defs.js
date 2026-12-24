// Original fictional weapons. damage falls off linearly between range[0] and range[1].
export const WEAPONS = {
  kestrel: { id: 'kestrel', name: 'KESTREL-5', class: 'Assault rifle', auto: true, rpm: 720, damage: [32, 21], range: [22, 55], headshot: 1.6, mag: 30, reserve: 180, reload: 2.1, reloadEmpty: 2.6, adsTime: .24, adsFov: 50, spreadHip: .028, spreadAds: .0012, recoil: { pitch: .011, yaw: .004 }, velocity: 800 },
  marten: { id: 'marten', name: 'MARTEN 9', class: 'Sidearm', auto: false, rpm: 420, damage: [38, 20], range: [12, 35], headshot: 1.7, mag: 15, reserve: 75, reload: 1.5, reloadEmpty: 1.8, adsTime: .16, adsFov: 58, spreadHip: .02, spreadAds: .002, recoil: { pitch: .018, yaw: .005 }, velocity: 400 },
};
