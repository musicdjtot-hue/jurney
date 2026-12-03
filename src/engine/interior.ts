import * as THREE from 'three';
import type { BuildingFootprint } from './physics';
import type { WaterSample } from './world';
import type { InteriorMode } from '../types/simulation';

export interface InteriorSeatAnchor {
  id: string;
  label: string;
  playerPos: THREE.Vector3;
  playerLookYaw: number;
  companionPos: THREE.Vector3;
  companionYaw: number;
  tableIndex: number; // -1 if lounge sofa
}

export interface InteriorBedAnchor {
  playerPos: THREE.Vector3;
  playerLookYaw: number;
  playerLookPitch: number;
  companionPos: THREE.Vector3;
  companionYaw: number;
}

const CAFE_BOUNDS = { minX: -5.8, maxX: 5.8, minZ: -4.8, maxZ: 4.9 };
const HOTEL_BOUNDS = { minX: -5.4, maxX: 5.4, minZ: -4.7, maxZ: 4.4 };
const OBS_BOUNDS = { minX: -6.0, maxX: 6.0, minZ: -5.2, maxZ: 5.1 };
const SERBOS_BOUNDS = { minX: -5.8, maxX: 5.8, minZ: -4.8, maxZ: 4.8 };
const AQUAPARK_BOUNDS = { minX: -13.6, maxX: 13.6, minZ: -12.0, maxZ: 12.1 };
const DEEP_POOL = { minX: -9.8, maxX: 3.2, minZ: -7.8, maxZ: 4.4, surfaceY: -0.15, bedY: -4.2 };
const SPLASH_POOL = { minX: 4.5, maxX: 11.2, minZ: -3.5, maxZ: 3.8, surfaceY: -0.15, bedY: -1.65 };

export class InteriorScene {
  public readonly group = new THREE.Group();
  private cafeGroup = new THREE.Group();
  private hotelGroup = new THREE.Group();
  private observatoryGroup = new THREE.Group();
  private serbosGroup = new THREE.Group();
  private aquaparkGroup = new THREE.Group();
  private orreryPlanets: { pivot: THREE.Group; speed: number }[] = [];
  private adamchikGroup = new THREE.Group();
  private adamchikHalo: THREE.Mesh | null = null;
  private serbosCoffeeGroup = new THREE.Group();
  private aquaparkSwimmers: {
    group: THREE.Group;
    leftArm: THREE.Mesh;
    rightArm: THREE.Mesh;
    cx: number;
    cz: number;
    rx: number;
    rz: number;
    speed: number;
    phase: number;
  }[] = [];
  private aquaparkSlideRiders: {
    group: THREE.Group;
    phase: number;
    speed: number;
  }[] = [];
  private aquaparkSlideCurve: THREE.CatmullRomCurve3 | null = null;
  private aquaparkWaterMat: THREE.MeshStandardMaterial | null = null;

  private cafeSeats: InteriorSeatAnchor[] = [];
  private hotelSeats: InteriorSeatAnchor[] = [];
  private obsSeats: InteriorSeatAnchor[] = [];
  private serbosSeats: InteriorSeatAnchor[] = [];
  private aquaparkSeats: InteriorSeatAnchor[] = [];
  private hotelBed: InteriorBedAnchor;

  private cafeCoffeeGroups: THREE.Group[] = [];
  private cafeObstacles: BuildingFootprint[] = [];
  private hotelObstacles: BuildingFootprint[] = [];
  private obsObstacles: BuildingFootprint[] = [];
  private serbosObstacles: BuildingFootprint[] = [];
  private aquaparkObstacles: BuildingFootprint[] = [];

  private interiorKeyLight: THREE.PointLight;
  private interiorFillLight: THREE.PointLight;
  private hotelLampLight: THREE.PointLight;
  private hotelCoveMat: THREE.MeshBasicMaterial;
  private skyViewMat: THREE.MeshBasicMaterial;

  private disposables: { dispose: () => void }[] = [];

  constructor(scene: THREE.Scene) {
    this.group.visible = false;
    scene.add(this.group);

    this.interiorKeyLight = new THREE.PointLight(0xffdfb0, 3.2, 26, 1.1);
    this.interiorKeyLight.position.set(0, 3.4, -0.5);
    this.group.add(this.interiorKeyLight);

    this.interiorFillLight = new THREE.PointLight(0x93c5fd, 1.4, 24, 1.2);
    this.interiorFillLight.position.set(-2.5, 2.8, 2.5);
    this.group.add(this.interiorFillLight);

    this.hotelLampLight = new THREE.PointLight(0xfde68a, 2.2, 16, 1.3);
    this.hotelLampLight.position.set(2.4, 1.9, 2.2);
    this.hotelGroup.add(this.hotelLampLight);

    this.hotelCoveMat = new THREE.MeshBasicMaterial({ color: 0xfbbf24, toneMapped: false });
    this.skyViewMat = new THREE.MeshBasicMaterial({
      color: 0xbae6fd,
      transparent: true,
      opacity: 0.14,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    this.disposables.push(this.hotelCoveMat, this.skyViewMat);

    this.group.add(this.cafeGroup);
    this.group.add(this.hotelGroup);
    this.group.add(this.observatoryGroup);
    this.group.add(this.serbosGroup);
    this.group.add(this.aquaparkGroup);

    this.buildCafeRoom();
    this.hotelBed = this.buildHotelRoom();
    this.buildObservatoryRoom();
    this.buildSerbosRoom();
    this.buildAquaparkRoom();
  }

  private addBox(
    parent: THREE.Group,
    w: number,
    h: number,
    d: number,
    x: number,
    y: number,
    z: number,
    mat: THREE.Material,
  ): THREE.Mesh {
    const geo = new THREE.BoxGeometry(w, h, d);
    this.disposables.push(geo);
    const mesh = new THREE.Mesh(geo, mat);
    mesh.position.set(x, y, z);
    parent.add(mesh);
    return mesh;
  }

  private buildCafeRoom(): void {
    const floorMat = new THREE.MeshStandardMaterial({ color: 0x2a211b, roughness: 0.58, metalness: 0.12 });
    const wallMat = new THREE.MeshStandardMaterial({ color: 0x161c28, roughness: 0.72, metalness: 0.18 });
    const counterMat = new THREE.MeshStandardMaterial({ color: 0x3b2a20, roughness: 0.45, metalness: 0.15 });
    const brassMat = new THREE.MeshStandardMaterial({ color: 0xd99b43, roughness: 0.25, metalness: 0.8 });
    const woodMat = new THREE.MeshStandardMaterial({ color: 0x5b3f2b, roughness: 0.42, metalness: 0.08 });
    const cushionMat = new THREE.MeshStandardMaterial({ color: 0x8b3a4a, roughness: 0.75, metalness: 0.05 });
    const glowAmber = new THREE.MeshBasicMaterial({ color: 0xfde68a, toneMapped: false });
    const glowCyan = new THREE.MeshBasicMaterial({ color: 0x38bdf8, toneMapped: false });
    const cupMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.2, metalness: 0.05 });
    const coffeeMat = new THREE.MeshStandardMaterial({ color: 0x3c2010, roughness: 0.12 });
    const plantMat = new THREE.MeshStandardMaterial({ color: 0x2f855a, roughness: 0.78 });
    this.disposables.push(
      floorMat,
      wallMat,
      counterMat,
      brassMat,
      woodMat,
      cushionMat,
      glowAmber,
      glowCyan,
      cupMat,
      coffeeMat,
      plantMat,
    );

    // Floor & ceiling
    this.addBox(this.cafeGroup, 13.6, 0.2, 11.8, 0, -0.1, 0, floorMat);
    this.addBox(this.cafeGroup, 13.6, 0.2, 11.8, 0, 4.1, 0, wallMat);

    // Side & back walls (front Z=-5.6 has panoramic glass window!)
    this.addBox(this.cafeGroup, 0.3, 4.2, 11.8, -6.65, 2.0, 0, wallMat);
    this.addBox(this.cafeGroup, 0.3, 4.2, 11.8, 6.65, 2.0, 0, wallMat);
    // Back wall with exit doorway gap at x in [-1.1, 1.1]
    this.addBox(this.cafeGroup, 5.4, 4.2, 0.3, -3.9, 2.0, 5.75, wallMat);
    this.addBox(this.cafeGroup, 5.4, 4.2, 0.3, 3.9, 2.0, 5.75, wallMat);
    this.addBox(this.cafeGroup, 2.4, 1.4, 0.3, 0, 3.4, 5.75, wallMat);
    // Exit door glow strip
    this.addBox(this.cafeGroup, 2.1, 0.12, 0.14, 0, 2.65, 5.58, glowCyan);

    // Panoramic window frame & subtle glass
    this.addBox(this.cafeGroup, 13.6, 0.75, 0.3, 0, 0.37, -5.75, wallMat);
    this.addBox(this.cafeGroup, 13.6, 0.55, 0.3, 0, 3.8, -5.75, wallMat);
    for (const px of [-3.3, 0, 3.3]) {
      this.addBox(this.cafeGroup, 0.18, 3.2, 0.24, px, 2.15, -5.75, wallMat);
    }
    this.addBox(this.cafeGroup, 13.0, 2.8, 0.04, 0, 2.15, -5.72, this.skyViewMat);

    // Bar counter on left (-X)
    this.addBox(this.cafeGroup, 1.4, 1.05, 6.4, -4.6, 0.525, -0.4, counterMat);
    this.addBox(this.cafeGroup, 1.56, 0.08, 6.6, -4.6, 1.08, -0.4, brassMat);
    // Espresso machine & glowing menu board on left wall
    this.addBox(this.cafeGroup, 0.65, 0.65, 1.2, -4.9, 1.44, -1.5, brassMat);
    this.addBox(this.cafeGroup, 0.1, 1.3, 3.8, -6.42, 2.45, -0.5, glowAmber);
    this.cafeObstacles.push({ x: -4.6, z: -0.4, halfW: 0.9, halfD: 3.4, height: 2 });

    // Potted café plants near window corners
    for (const px of [-5.5, 5.5]) {
      this.addBox(this.cafeGroup, 0.55, 0.55, 0.55, px, 0.275, -4.8, brassMat);
      this.addBox(this.cafeGroup, 0.72, 1.1, 0.72, px, 1.0, -4.8, plantMat);
    }

    // 3 Cozy Tables + 2 Chairs each + Hidden Coffee Cups Group
    const tableCoords: [number, number][] = [
      [0.4, -2.9],
      [3.9, -2.1],
      [2.5, 1.7],
    ];

    const tableTopGeo = new THREE.CylinderGeometry(0.62, 0.62, 0.06, 20);
    const tableLegGeo = new THREE.CylinderGeometry(0.06, 0.16, 0.74, 12);
    const chairSeatGeo = new THREE.BoxGeometry(0.46, 0.07, 0.46);
    const chairBackGeo = new THREE.BoxGeometry(0.46, 0.46, 0.06);
    const chairLegGeo = new THREE.CylinderGeometry(0.025, 0.02, 0.45, 8);
    const cupGeo = new THREE.CylinderGeometry(0.055, 0.04, 0.09, 12);
    const saucerGeo = new THREE.CylinderGeometry(0.09, 0.07, 0.02, 12);
    const coffeeTopGeo = new THREE.CircleGeometry(0.048, 10);
    coffeeTopGeo.rotateX(-Math.PI / 2);
    this.disposables.push(tableTopGeo, tableLegGeo, chairSeatGeo, chairBackGeo, chairLegGeo, cupGeo, saucerGeo, coffeeTopGeo);

    tableCoords.forEach(([tx, tz], idx) => {
      const top = new THREE.Mesh(tableTopGeo, woodMat);
      top.position.set(tx, 0.75, tz);
      this.cafeGroup.add(top);

      const leg = new THREE.Mesh(tableLegGeo, brassMat);
      leg.position.set(tx, 0.37, tz);
      this.cafeGroup.add(leg);

      // Warm pendant lamp above table
      this.addBox(this.cafeGroup, 0.34, 0.14, 0.34, tx, 2.95, tz, glowAmber);
      this.addBox(this.cafeGroup, 0.03, 1.1, 0.03, tx, 3.55, tz, brassMat);

      // 2 Chairs facing across Z (-Z side = companion, +Z side = player facing window & companion!)
      for (const side of [-1, 1]) {
        const cz = tz + side * 0.86;
        const seat = new THREE.Mesh(chairSeatGeo, cushionMat);
        seat.position.set(tx, 0.45, cz);
        this.cafeGroup.add(seat);

        const back = new THREE.Mesh(chairBackGeo, woodMat);
        back.position.set(tx, 0.68, cz + side * 0.21);
        this.cafeGroup.add(back);

        for (const lx of [-0.18, 0.18]) {
          for (const lz of [-0.18, 0.18]) {
            const cLeg = new THREE.Mesh(chairLegGeo, brassMat);
            cLeg.position.set(tx + lx, 0.225, cz + lz);
            this.cafeGroup.add(cLeg);
          }
        }
      }

      // Coffee cups & saucers on table (visible once ordered)
      const cupsGroup = new THREE.Group();
      cupsGroup.visible = false;
      for (const side of [-1, 1]) {
        const saucer = new THREE.Mesh(saucerGeo, cupMat);
        saucer.position.set(tx + side * 0.08, 0.79, tz + side * 0.26);
        cupsGroup.add(saucer);

        const cup = new THREE.Mesh(cupGeo, cupMat);
        cup.position.set(tx + side * 0.08, 0.84, tz + side * 0.26);
        cupsGroup.add(cup);

        const drink = new THREE.Mesh(coffeeTopGeo, coffeeMat);
        drink.position.set(tx + side * 0.08, 0.884, tz + side * 0.26);
        cupsGroup.add(drink);
      }
      this.cafeGroup.add(cupsGroup);
      this.cafeCoffeeGroups.push(cupsGroup);

      this.cafeObstacles.push({ x: tx, z: tz, halfW: 0.75, halfD: 1.08, height: 1.5 });

      this.cafeSeats.push({
        id: `cafe_table_${idx}`,
        label: 'Сесть за столик',
        playerPos: new THREE.Vector3(tx, 1.15, tz + 0.86),
        playerLookYaw: 0, // faces -Z across table toward companion & panoramic window
        companionPos: new THREE.Vector3(tx, 0, tz - 0.86),
        companionYaw: Math.PI, // faces +Z toward player!
        tableIndex: idx,
      });
    });
  }

  private buildHotelRoom(): InteriorBedAnchor {
    const floorMat = new THREE.MeshStandardMaterial({ color: 0x33241c, roughness: 0.5, metalness: 0.1 });
    const wallMat = new THREE.MeshStandardMaterial({ color: 0x181c26, roughness: 0.75, metalness: 0.12 });
    const rugMat = new THREE.MeshStandardMaterial({ color: 0x2c3347, roughness: 0.92, metalness: 0.02 });
    const bedFrameMat = new THREE.MeshStandardMaterial({ color: 0x3b2d26, roughness: 0.55, metalness: 0.1 });
    const sheetMat = new THREE.MeshStandardMaterial({ color: 0xf1f5f9, roughness: 0.82, metalness: 0.02 });
    const blanketMat = new THREE.MeshStandardMaterial({ color: 0x4b556e, roughness: 0.86, metalness: 0.04 });
    const pillowMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.8 });
    const sofaMat = new THREE.MeshStandardMaterial({ color: 0x4f3b4a, roughness: 0.82, metalness: 0.04 });
    const woodMat = new THREE.MeshStandardMaterial({ color: 0x4c3728, roughness: 0.45, metalness: 0.08 });
    const lampShadeMat = new THREE.MeshBasicMaterial({ color: 0xfef08a, toneMapped: false });

    this.disposables.push(
      floorMat,
      wallMat,
      rugMat,
      bedFrameMat,
      sheetMat,
      blanketMat,
      pillowMat,
      sofaMat,
      woodMat,
      lampShadeMat,
    );

    // Floor, rug & ceiling
    this.addBox(this.hotelGroup, 12.6, 0.2, 11.2, 0, -0.1, 0, floorMat);
    this.addBox(this.hotelGroup, 6.4, 0.03, 5.2, 0.2, 0.015, 0.2, rugMat);
    this.addBox(this.hotelGroup, 12.6, 0.2, 11.2, 0, 3.7, 0, wallMat);
    // Ambient ceiling cove LED strip
    this.addBox(this.hotelGroup, 9.6, 0.06, 0.12, 0, 3.56, -4.6, this.hotelCoveMat);
    this.addBox(this.hotelGroup, 9.6, 0.06, 0.12, 0, 3.56, 3.8, this.hotelCoveMat);

    // Side & back walls (front Z=-5.4 is huge panoramic sky window)
    this.addBox(this.hotelGroup, 0.3, 3.8, 11.2, -6.15, 1.8, 0, wallMat);
    this.addBox(this.hotelGroup, 0.3, 3.8, 11.2, 6.15, 1.8, 0, wallMat);
    this.addBox(this.hotelGroup, 5.0, 3.8, 0.3, -3.65, 1.8, 5.35, wallMat);
    this.addBox(this.hotelGroup, 5.0, 3.8, 0.3, 3.65, 1.8, 5.35, wallMat);
    this.addBox(this.hotelGroup, 2.4, 1.2, 0.3, 0, 3.1, 5.35, wallMat);
    this.addBox(this.hotelGroup, 2.1, 0.1, 0.12, 0, 2.48, 5.18, this.hotelCoveMat);

    // Panoramic window
    this.addBox(this.hotelGroup, 12.6, 0.55, 0.3, 0, 0.275, -5.45, wallMat);
    this.addBox(this.hotelGroup, 12.6, 0.45, 0.3, 0, 3.45, -5.45, wallMat);
    for (const px of [-3.1, 0, 3.1]) {
      this.addBox(this.hotelGroup, 0.16, 2.8, 0.22, px, 1.9, -5.45, wallMat);
    }
    this.addBox(this.hotelGroup, 12.0, 2.7, 0.04, 0, 1.9, -5.42, this.skyViewMat);

    // Lounge Sofa facing panoramic window (left side of suite)
    const sx = -2.8;
    const sz = -0.8;
    this.addBox(this.hotelGroup, 2.4, 0.4, 1.0, sx, 0.24, sz, sofaMat);
    this.addBox(this.hotelGroup, 2.4, 0.56, 0.22, sx, 0.68, sz + 0.42, sofaMat);
    this.addBox(this.hotelGroup, 0.22, 0.45, 1.0, sx - 1.1, 0.52, sz, sofaMat);
    this.addBox(this.hotelGroup, 0.22, 0.45, 1.0, sx + 1.1, 0.52, sz, sofaMat);
    // Coffee table in front of sofa
    this.addBox(this.hotelGroup, 1.5, 0.08, 0.78, sx, 0.44, sz - 1.35, woodMat);
    this.addBox(this.hotelGroup, 0.25, 0.4, 0.25, sx, 0.2, sz - 1.35, bedFrameMat);
    this.hotelObstacles.push({ x: sx, z: sz - 0.5, halfW: 1.3, halfD: 1.25, height: 1.5 });

    this.hotelSeats.push({
      id: 'hotel_sofa',
      label: 'Присесть на диван',
      playerPos: new THREE.Vector3(sx + 0.45, 1.08, sz),
      playerLookYaw: 0, // looks out the panoramic window
      companionPos: new THREE.Vector3(sx - 0.55, 0, sz + 0.05),
      companionYaw: -0.25,
      tableIndex: -1,
    });

    // King-Size Double Bed on right side, oriented so pillows are at +Z and you look out at the window (-Z)!
    const bx = 2.4;
    const bz = 1.45;
    // Frame + headboard at +Z (z = 2.68)
    this.addBox(this.hotelGroup, 2.46, 0.34, 2.48, bx, 0.17, bz, bedFrameMat);
    this.addBox(this.hotelGroup, 2.54, 1.18, 0.18, bx, 0.74, bz + 1.24, bedFrameMat);
    // Mattress + sheet
    this.addBox(this.hotelGroup, 2.26, 0.24, 2.28, bx, 0.46, bz - 0.02, sheetMat);
    // Folded soft blanket over lower 2/3 of bed
    this.addBox(this.hotelGroup, 2.3, 0.06, 1.45, bx, 0.59, bz - 0.44, blanketMat);
    // Two fluffy pillows at +Z head of bed
    this.addBox(this.hotelGroup, 0.76, 0.14, 0.48, bx - 0.54, 0.63, bz + 0.82, pillowMat);
    this.addBox(this.hotelGroup, 0.76, 0.14, 0.48, bx + 0.54, 0.63, bz + 0.82, pillowMat);

    // Nightstands + glowing bedside lamps
    for (const nx of [bx - 1.56, bx + 1.56]) {
      this.addBox(this.hotelGroup, 0.52, 0.54, 0.48, nx, 0.27, bz + 0.96, woodMat);
      this.addBox(this.hotelGroup, 0.06, 0.24, 0.06, nx, 0.66, bz + 0.96, bedFrameMat);
      this.addBox(this.hotelGroup, 0.24, 0.2, 0.24, nx, 0.84, bz + 0.96, lampShadeMat);
    }

    this.hotelObstacles.push({ x: bx, z: bz, halfW: 1.85, halfD: 1.38, height: 1.4 });

    return {
      // Player lies on right side of bed (looking slightly up at sky/window & left toward companion)
      playerPos: new THREE.Vector3(bx + 0.54, 0.96, bz + 0.78),
      playerLookYaw: 0.28,
      playerLookPitch: 0.22,
      // Companion lies on left side of bed facing +Z (head toward pillow at bz+0.82, turning toward player at +X)
      companionPos: new THREE.Vector3(bx - 0.52, 0, bz - 0.25),
      companionYaw: Math.PI,
    };
  }

  private buildObservatoryRoom(): void {
    const floorMat = new THREE.MeshStandardMaterial({ color: 0x101827, roughness: 0.32, metalness: 0.35 });
    const wallMat = new THREE.MeshStandardMaterial({ color: 0x141b2b, roughness: 0.65, metalness: 0.25 });
    const brassMat = new THREE.MeshStandardMaterial({ color: 0xd99b43, roughness: 0.22, metalness: 0.85 });
    const benchMat = new THREE.MeshStandardMaterial({ color: 0x2b364f, roughness: 0.75, metalness: 0.08 });
    const glowCyan = new THREE.MeshBasicMaterial({ color: 0x38bdf8, toneMapped: false });
    const glowGold = new THREE.MeshBasicMaterial({ color: 0xfde047, toneMapped: false });
    const glowRose = new THREE.MeshBasicMaterial({ color: 0xf472b6, toneMapped: false });
    const glowEmerald = new THREE.MeshBasicMaterial({ color: 0x34d399, toneMapped: false });
    const domeGlassMat = new THREE.MeshBasicMaterial({
      color: 0xbae6fd,
      transparent: true,
      opacity: 0.08,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    this.disposables.push(
      floorMat,
      wallMat,
      brassMat,
      benchMat,
      glowCyan,
      glowGold,
      glowRose,
      glowEmerald,
      domeGlassMat,
    );

    // Circular star-deck floor
    const floorGeo = new THREE.CylinderGeometry(7.2, 7.2, 0.2, 28);
    const floorMesh = new THREE.Mesh(floorGeo, floorMat);
    floorMesh.position.set(0, -0.1, 0);
    this.observatoryGroup.add(floorMesh);

    const ringGeo = new THREE.RingGeometry(4.4, 4.55, 48);
    ringGeo.rotateX(-Math.PI / 2);
    const ringMesh = new THREE.Mesh(ringGeo, glowCyan);
    ringMesh.position.set(0, 0.015, -0.8);
    this.observatoryGroup.add(ringMesh);
    this.disposables.push(floorGeo, ringGeo);

    // Low perimeter wall + tall glass dome ribs + sky glass cupola
    this.addBox(this.observatoryGroup, 0.3, 1.35, 11.4, -6.5, 0.68, 0, wallMat);
    this.addBox(this.observatoryGroup, 0.3, 1.35, 11.4, 6.5, 0.68, 0, wallMat);
    this.addBox(this.observatoryGroup, 13.0, 1.15, 0.3, 0, 0.58, -5.8, wallMat);
    this.addBox(this.observatoryGroup, 5.2, 3.8, 0.3, -3.9, 1.9, 5.65, wallMat);
    this.addBox(this.observatoryGroup, 5.2, 3.8, 0.3, 3.9, 1.9, 5.65, wallMat);
    this.addBox(this.observatoryGroup, 2.8, 1.3, 0.3, 0, 3.15, 5.65, wallMat);
    this.addBox(this.observatoryGroup, 2.3, 0.1, 0.14, 0, 2.48, 5.48, glowCyan);

    // Glass dome cupola over the observatory
    const domeGeo = new THREE.SphereGeometry(7.4, 24, 14, 0, Math.PI * 2, 0, Math.PI * 0.46);
    const domeMesh = new THREE.Mesh(domeGeo, domeGlassMat);
    domeMesh.position.set(0, 1.1, -0.2);
    this.observatoryGroup.add(domeMesh);

    const ribGeo = new THREE.TorusGeometry(7.42, 0.08, 6, 32, Math.PI);
    for (let r = 0; r < 4; r++) {
      const rib = new THREE.Mesh(ribGeo, wallMat);
      rib.position.set(0, 1.1, -0.2);
      rib.rotation.y = (r * Math.PI) / 4;
      this.observatoryGroup.add(rib);
    }
    this.disposables.push(domeGeo, ribGeo);

    // Central Holographic Galaxy Orrery Pedestal
    const pedGeo = new THREE.CylinderGeometry(1.15, 1.35, 0.78, 20);
    const pedMesh = new THREE.Mesh(pedGeo, wallMat);
    pedMesh.position.set(0, 0.39, -1.0);
    this.observatoryGroup.add(pedMesh);

    const pedRimGeo = new THREE.TorusGeometry(1.16, 0.035, 8, 32);
    pedRimGeo.rotateX(Math.PI / 2);
    const pedRim = new THREE.Mesh(pedRimGeo, glowCyan);
    pedRim.position.set(0, 0.79, -1.0);
    this.observatoryGroup.add(pedRim);

    const sunGeo = new THREE.SphereGeometry(0.24, 16, 12);
    const sunMesh = new THREE.Mesh(sunGeo, glowGold);
    sunMesh.position.set(0, 1.65, -1.0);
    this.observatoryGroup.add(sunMesh);

    const orbitRadii = [0.52, 0.84, 1.18, 1.54];
    const orbitSpeeds = [1.3, 0.85, 0.55, 0.36];
    const planetSizes = [0.065, 0.09, 0.075, 0.11];
    const planetMats = [glowCyan, glowRose, glowEmerald, glowGold];
    const orbitRingGeoList: THREE.TorusGeometry[] = [];
    const miniPlanetGeo = new THREE.SphereGeometry(1, 12, 10);
    this.disposables.push(pedGeo, pedRimGeo, sunGeo, miniPlanetGeo);

    for (let i = 0; i < orbitRadii.length; i++) {
      const oRingGeo = new THREE.TorusGeometry(orbitRadii[i], 0.008, 6, 36);
      oRingGeo.rotateX(Math.PI / 2);
      orbitRingGeoList.push(oRingGeo);
      this.disposables.push(oRingGeo);

      const oRing = new THREE.Mesh(oRingGeo, glowCyan);
      oRing.position.set(0, 1.65, -1.0);
      this.observatoryGroup.add(oRing);

      const pivot = new THREE.Group();
      pivot.position.set(0, 1.65, -1.0);
      pivot.rotation.y = i * 1.4;
      pivot.rotation.z = (i % 2 === 0 ? 1 : -1) * 0.09;

      const pMesh = new THREE.Mesh(miniPlanetGeo, planetMats[i]);
      pMesh.scale.setScalar(planetSizes[i]);
      pMesh.position.set(orbitRadii[i], 0, 0);
      pivot.add(pMesh);

      this.observatoryGroup.add(pivot);
      this.orreryPlanets.push({ pivot, speed: orbitSpeeds[i] });
    }

    this.obsObstacles.push({ x: 0, z: -1.0, halfW: 1.45, halfD: 1.45, height: 2.0 });

    // Brass Sky Telescope near front panoramic glass
    const scopeStandGeo = new THREE.CylinderGeometry(0.06, 0.25, 1.15, 10);
    const scopeStand = new THREE.Mesh(scopeStandGeo, wallMat);
    scopeStand.position.set(-3.4, 0.575, -3.9);
    this.observatoryGroup.add(scopeStand);
    const scopeTubeGeo = new THREE.CylinderGeometry(0.11, 0.08, 1.4, 12);
    const scopeTube = new THREE.Mesh(scopeTubeGeo, brassMat);
    scopeTube.position.set(-3.4, 1.3, -4.1);
    scopeTube.rotation.x = Math.PI * 0.34;
    this.observatoryGroup.add(scopeTube);
    this.disposables.push(scopeStandGeo, scopeTubeGeo);
    this.obsObstacles.push({ x: -3.4, z: -4.0, halfW: 0.7, halfD: 0.8, height: 1.8 });

    // Stargazing Panoramic Lounge Bench facing the Holographic Orrery & Sky Dome
    const bx = 0;
    const bz = 2.0;
    this.addBox(this.observatoryGroup, 2.7, 0.42, 0.95, bx, 0.21, bz, benchMat);
    this.addBox(this.observatoryGroup, 2.7, 0.46, 0.18, bx, 0.62, bz + 0.38, benchMat);
    this.obsObstacles.push({ x: bx, z: bz, halfW: 1.42, halfD: 0.56, height: 1.1 });

    this.obsSeats.push({
      id: 'observatory_bench',
      label: 'Присесть на скамью',
      playerPos: new THREE.Vector3(bx - 0.5, 1.1, bz),
      playerLookYaw: 0, // looks -Z toward rotating holographic planets & glass sky dome
      companionPos: new THREE.Vector3(bx + 0.52, 0, bz),
      companionYaw: 0,
      tableIndex: -1,
    });
  }

  private buildSerbosRoom(): void {
    const floorMat = new THREE.MeshStandardMaterial({ color: 0x3b271a, roughness: 0.56, metalness: 0.08 });
    const wallMat = new THREE.MeshStandardMaterial({ color: 0x26201c, roughness: 0.78, metalness: 0.08 });
    const rugMat = new THREE.MeshStandardMaterial({ color: 0x7c2d12, roughness: 0.92, metalness: 0.02 });
    const woodMat = new THREE.MeshStandardMaterial({ color: 0x6b442a, roughness: 0.45, metalness: 0.08 });
    const sweaterMat = new THREE.MeshStandardMaterial({ color: 0xb45309, roughness: 0.76, metalness: 0.05 });
    const pantsMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.82 });
    const skinMat = new THREE.MeshStandardMaterial({ color: 0xf1c2a0, roughness: 0.55 });
    const beardMat = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.78 });
    const lakeViewMat = new THREE.MeshBasicMaterial({ color: 0x1d4ed8, transparent: true, opacity: 0.36 });
    const warmGlow = new THREE.MeshBasicMaterial({ color: 0xfde68a, toneMapped: false });
    const aiCyanMat = new THREE.MeshBasicMaterial({ color: 0x38bdf8, toneMapped: false });
    const aiGoldMat = new THREE.MeshBasicMaterial({ color: 0xfde047, toneMapped: false });
    const aiBodyMat = new THREE.MeshStandardMaterial({
      color: 0x0ea5e9,
      emissive: 0x0284c7,
      emissiveIntensity: 0.65,
      roughness: 0.2,
      metalness: 0.65,
      transparent: true,
      opacity: 0.9,
    });
    const cupMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.22 });
    const coffeeMat = new THREE.MeshStandardMaterial({ color: 0x3c2010, roughness: 0.14 });

    this.disposables.push(
      floorMat,
      wallMat,
      rugMat,
      woodMat,
      sweaterMat,
      pantsMat,
      skinMat,
      beardMat,
      lakeViewMat,
      warmGlow,
      aiCyanMat,
      aiGoldMat,
      aiBodyMat,
      cupMat,
      coffeeMat,
    );

    // Warm floor, woven rug, walls, and timber ceiling
    this.addBox(this.serbosGroup, 13.4, 0.2, 11.4, 0, -0.1, 0, floorMat);
    this.addBox(this.serbosGroup, 5.6, 0.03, 4.4, -0.6, 0.015, -1.2, rugMat);
    this.addBox(this.serbosGroup, 13.4, 0.2, 11.4, 0, 3.9, 0, wallMat);
    this.addBox(this.serbosGroup, 0.3, 4.0, 11.4, -6.55, 1.9, 0, wallMat);
    this.addBox(this.serbosGroup, 0.3, 4.0, 11.4, 6.55, 1.9, 0, wallMat);

    // Back wall with doorway gap at x in [-1.1, 1.1]
    this.addBox(this.serbosGroup, 5.2, 4.0, 0.3, -3.9, 1.9, 5.55, wallMat);
    this.addBox(this.serbosGroup, 5.2, 4.0, 0.3, 3.9, 1.9, 5.55, wallMat);
    this.addBox(this.serbosGroup, 2.4, 1.3, 0.3, 0, 3.25, 5.55, wallMat);
    this.addBox(this.serbosGroup, 2.1, 0.12, 0.14, 0, 2.58, 5.38, warmGlow);

    // Front panoramic window overlooking the blue lake & sky
    this.addBox(this.serbosGroup, 13.4, 0.8, 0.3, 0, 0.4, -5.55, wallMat);
    this.addBox(this.serbosGroup, 13.4, 0.55, 0.3, 0, 3.6, -5.55, wallMat);
    for (const wx of [-3.2, 0, 3.2]) {
      this.addBox(this.serbosGroup, 0.18, 2.8, 0.24, wx, 2.05, -5.55, wallMat);
    }
    this.addBox(this.serbosGroup, 12.6, 0.9, 0.04, 0, 1.25, -5.53, lakeViewMat);
    this.addBox(this.serbosGroup, 12.6, 1.9, 0.04, 0, 2.55, -5.53, this.skyViewMat);

    // Cozy fireplace hearth on left wall (-X)
    this.addBox(this.serbosGroup, 0.95, 2.5, 2.2, -5.95, 1.25, -1.2, wallMat);
    this.addBox(this.serbosGroup, 0.25, 0.72, 1.1, -5.48, 0.48, -1.2, warmGlow);
    this.serbosObstacles.push({ x: -5.85, z: -1.2, halfW: 0.75, halfD: 1.2, height: 2.5 });

    // Wooden coffee table at (-0.6, 0, -1.3)
    const tx = -0.6;
    const tz = -1.3;
    this.addBox(this.serbosGroup, 1.65, 0.08, 1.05, tx, 0.74, tz, woodMat);
    for (const lx of [-0.68, 0.68]) {
      for (const lz of [-0.42, 0.42]) {
        this.addBox(this.serbosGroup, 0.09, 0.72, 0.09, tx + lx, 0.36, tz + lz, woodMat);
      }
    }
    this.addBox(this.serbosGroup, 0.36, 0.16, 0.36, tx, 2.95, tz, warmGlow);
    this.serbosObstacles.push({ x: tx, z: tz, halfW: 1.05, halfD: 0.95, height: 1.4 });

    // Chairs around table (+Z for player, -Z for Serbos, +X for companion)
    for (const [cx, cz, backDz, backDx] of [
      [tx, tz + 0.88, 0.22, 0],
      [tx, tz - 0.88, -0.22, 0],
      [tx + 1.12, tz + 0.35, 0, 0.22],
    ]) {
      this.addBox(this.serbosGroup, 0.46, 0.07, 0.46, cx, 0.45, cz, rugMat);
      this.addBox(
        this.serbosGroup,
        backDx !== 0 ? 0.07 : 0.46,
        0.48,
        backDz !== 0 ? 0.07 : 0.46,
        cx + backDx,
        0.7,
        cz + backDz,
        woodMat,
      );
      this.addBox(this.serbosGroup, 0.06, 0.44, 0.06, cx, 0.22, cz, woodMat);
    }

    // Coffee mugs on Serbos's table (shown when drinking coffee together)
    this.serbosCoffeeGroup.visible = false;
    const cupGeo = new THREE.CylinderGeometry(0.06, 0.045, 0.1, 12);
    const coffeeTopGeo = new THREE.CircleGeometry(0.052, 10);
    coffeeTopGeo.rotateX(-Math.PI / 2);
    this.disposables.push(cupGeo, coffeeTopGeo);
    for (const [ox, oz] of [
      [-0.18, 0.24],
      [-0.12, -0.24],
      [0.34, 0.08],
    ]) {
      const cup = new THREE.Mesh(cupGeo, cupMat);
      cup.position.set(tx + ox, 0.83, tz + oz);
      this.serbosCoffeeGroup.add(cup);
      const top = new THREE.Mesh(coffeeTopGeo, coffeeMat);
      top.position.set(tx + ox, 0.882, tz + oz);
      this.serbosCoffeeGroup.add(top);
    }
    this.serbosGroup.add(this.serbosCoffeeGroup);

    // Сербос character sitting warmly across the table facing the player (+Z)
    const serbosChar = new THREE.Group();
    serbosChar.position.set(tx, 0, tz - 0.86);
    const legGeo = new THREE.CapsuleGeometry(0.075, 0.34, 6, 10);
    for (const side of [-1, 1]) {
      const thigh = new THREE.Mesh(legGeo, pantsMat);
      thigh.rotation.x = Math.PI / 2;
      thigh.position.set(side * 0.11, 0.52, 0.2);
      serbosChar.add(thigh);
    }
    const sTorsoGeo = new THREE.CylinderGeometry(0.18, 0.2, 0.56, 14);
    const sTorso = new THREE.Mesh(sTorsoGeo, sweaterMat);
    sTorso.position.set(0, 0.8, 0);
    serbosChar.add(sTorso);
    const sArmGeo = new THREE.CapsuleGeometry(0.052, 0.28, 6, 8);
    for (const side of [-1, 1]) {
      const arm = new THREE.Mesh(sArmGeo, sweaterMat);
      arm.position.set(side * 0.21, 0.78, 0.14);
      arm.rotation.x = -0.85;
      serbosChar.add(arm);
    }
    const sHeadGeo = new THREE.SphereGeometry(0.14, 14, 12);
    const sHead = new THREE.Mesh(sHeadGeo, skinMat);
    sHead.position.set(0, 1.24, 0.01);
    serbosChar.add(sHead);
    const sBeardGeo = new THREE.SphereGeometry(0.115, 10, 8);
    const sBeard = new THREE.Mesh(sBeardGeo, beardMat);
    sBeard.scale.set(1.05, 0.9, 0.85);
    sBeard.position.set(0, 1.15, 0.085);
    serbosChar.add(sBeard);
    const sHairGeo = new THREE.SphereGeometry(0.145, 12, 8, 0, Math.PI * 2, 0, Math.PI * 0.56);
    const sHair = new THREE.Mesh(sHairGeo, beardMat);
    sHair.position.set(0, 1.26, 0);
    serbosChar.add(sHair);
    this.serbosGroup.add(serbosChar);
    this.disposables.push(legGeo, sTorsoGeo, sArmGeo, sHeadGeo, sBeardGeo, sHairGeo);

    // Адамчик ИИ corner pedestal & cute glowing AI son figure at (2.8, 0, -2.5)
    const ax = 2.8;
    const az = -2.5;
    const pedGeo = new THREE.CylinderGeometry(0.68, 0.82, 0.72, 20);
    const ped = new THREE.Mesh(pedGeo, woodMat);
    ped.position.set(ax, 0.36, az);
    this.serbosGroup.add(ped);

    const pedRingGeo = new THREE.TorusGeometry(0.7, 0.03, 8, 28);
    pedRingGeo.rotateX(Math.PI / 2);
    const pedRing = new THREE.Mesh(pedRingGeo, aiCyanMat);
    pedRing.position.set(ax, 0.73, az);
    this.serbosGroup.add(pedRing);

    this.adamchikGroup.position.set(ax, 1.12, az);
    const adTorsoGeo = new THREE.CapsuleGeometry(0.14, 0.24, 8, 12);
    const adTorso = new THREE.Mesh(adTorsoGeo, aiBodyMat);
    this.adamchikGroup.add(adTorso);

    const adCoreGeo = new THREE.OctahedronGeometry(0.08, 0);
    const adCore = new THREE.Mesh(adCoreGeo, aiGoldMat);
    adCore.position.set(0, 0.04, 0.13);
    this.adamchikGroup.add(adCore);

    const adHeadGeo = new THREE.SphereGeometry(0.15, 16, 12);
    const adHead = new THREE.Mesh(adHeadGeo, aiBodyMat);
    adHead.position.set(0, 0.34, 0);
    this.adamchikGroup.add(adHead);

    const adEyeGeo = new THREE.SphereGeometry(0.028, 8, 8);
    for (const ex of [-0.055, 0.055]) {
      const eye = new THREE.Mesh(adEyeGeo, aiGoldMat);
      eye.position.set(ex, 0.36, 0.135);
      this.adamchikGroup.add(eye);
    }

    const adArmGeo = new THREE.CapsuleGeometry(0.04, 0.16, 6, 8);
    for (const side of [-1, 1]) {
      const arm = new THREE.Mesh(adArmGeo, aiBodyMat);
      arm.position.set(side * 0.21, 0.08, 0.04);
      arm.rotation.z = side * -0.55;
      this.adamchikGroup.add(arm);
    }

    const adHaloGeo = new THREE.TorusGeometry(0.24, 0.018, 8, 24);
    this.adamchikHalo = new THREE.Mesh(adHaloGeo, aiCyanMat);
    this.adamchikHalo.position.set(0, 0.56, 0);
    this.adamchikHalo.rotation.x = Math.PI / 2;
    this.adamchikGroup.add(this.adamchikHalo);

    this.serbosGroup.add(this.adamchikGroup);
    this.serbosObstacles.push({ x: ax, z: az, halfW: 0.9, halfD: 0.9, height: 2.1 });
    this.disposables.push(pedGeo, pedRingGeo, adTorsoGeo, adCoreGeo, adHeadGeo, adEyeGeo, adArmGeo, adHaloGeo);

    this.serbosSeats.push({
      id: 'serbos_table',
      label: 'Присесть за стол к Сербосу',
      playerPos: new THREE.Vector3(tx, 1.15, tz + 0.88),
      playerLookYaw: 0, // faces Serbos & lakeside window
      companionPos: new THREE.Vector3(tx + 1.12, 0, tz + 0.35),
      companionYaw: 0.55,
      tableIndex: 0,
    });
  }

  private buildAquaparkRoom(): void {
    const deckMat = new THREE.MeshStandardMaterial({ color: 0xdbeafe, roughness: 0.58, metalness: 0.08 });
    const wallMat = new THREE.MeshStandardMaterial({ color: 0x162235, roughness: 0.65, metalness: 0.22 });
    const poolWallMat = new THREE.MeshStandardMaterial({ color: 0x0e7490, roughness: 0.42, metalness: 0.15 });
    const poolFloorMat = new THREE.MeshStandardMaterial({ color: 0x155e75, roughness: 0.36, metalness: 0.12 });
    const waterMat = new THREE.MeshStandardMaterial({
      color: 0x22d3ee,
      emissive: 0x0891b2,
      emissiveIntensity: 0.32,
      roughness: 0.1,
      metalness: 0.25,
      transparent: true,
      opacity: 0.58,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    this.aquaparkWaterMat = waterMat;

    const slideMat = new THREE.MeshStandardMaterial({
      color: 0x06b6d4,
      emissive: 0x0284c7,
      emissiveIntensity: 0.28,
      roughness: 0.16,
      metalness: 0.28,
      side: THREE.DoubleSide,
    });
    const steelMat = new THREE.MeshStandardMaterial({ color: 0x64748b, roughness: 0.32, metalness: 0.72 });
    const woodMat = new THREE.MeshStandardMaterial({ color: 0x92400e, roughness: 0.48, metalness: 0.08 });
    const cushionMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.72 });
    const palmTrunkMat = new THREE.MeshStandardMaterial({ color: 0x78350f, roughness: 0.85 });
    const palmLeafMat = new THREE.MeshStandardMaterial({ color: 0x16a34a, roughness: 0.72, side: THREE.DoubleSide });
    const glowCyan = new THREE.MeshBasicMaterial({ color: 0x38bdf8, toneMapped: false });
    const glowAmber = new THREE.MeshBasicMaterial({ color: 0xfbbf24, toneMapped: false });
    const skinMat = new THREE.MeshStandardMaterial({ color: 0xf1c2a0, roughness: 0.52 });

    this.disposables.push(
      deckMat,
      wallMat,
      poolWallMat,
      poolFloorMat,
      waterMat,
      slideMat,
      steelMat,
      woodMat,
      cushionMat,
      palmTrunkMat,
      palmLeafMat,
      glowCyan,
      glowAmber,
      skinMat,
    );

    // Tile deck sections framed around the Deep Pool (-9.8..3.2, -7.8..4.4) and Splash Pool (4.5..11.2, -3.5..3.8)
    // West promenade (x: -14.5..-9.8)
    this.addBox(this.aquaparkGroup, 4.7, 0.3, 26.2, -12.15, -0.15, 0, deckMat);
    // East strip (x: 11.2..14.5)
    this.addBox(this.aquaparkGroup, 3.3, 0.3, 26.2, 12.85, -0.15, 0, deckMat);
    // North deck (z: -13.1..-7.8)
    this.addBox(this.aquaparkGroup, 21.0, 0.3, 5.3, 0.7, -0.15, -10.45, deckMat);
    // Bridge walkway between pools (x: 3.2..4.5, z: -7.8..4.4)
    this.addBox(this.aquaparkGroup, 1.3, 0.3, 12.2, 3.85, -0.15, -1.7, deckMat);
    // North of splash pool (x: 4.5..11.2, z: -7.8..-3.5)
    this.addBox(this.aquaparkGroup, 6.7, 0.3, 4.3, 7.85, -0.15, -5.65, deckMat);
    // South promenade & elevator lobby (z: 4.4..13.1)
    this.addBox(this.aquaparkGroup, 21.0, 0.3, 8.7, 0.7, -0.15, 8.75, deckMat);
    // Small bridge south-east filler (x: 4.5..11.2, z: 3.8..4.4)
    this.addBox(this.aquaparkGroup, 6.7, 0.3, 0.6, 7.85, -0.15, 4.1, deckMat);

    // Deep Diving Pool basin (-9.8..3.2, -7.8..4.4, depth -4.2)
    this.addBox(this.aquaparkGroup, 13.4, 0.3, 12.6, -3.3, -4.35, -1.7, poolFloorMat);
    this.addBox(this.aquaparkGroup, 0.3, 4.3, 12.4, -9.95, -2.1, -1.7, poolWallMat);
    this.addBox(this.aquaparkGroup, 0.3, 4.3, 12.4, 3.35, -2.1, -1.7, poolWallMat);
    this.addBox(this.aquaparkGroup, 13.4, 4.3, 0.3, -3.3, -2.1, -7.95, poolWallMat);
    this.addBox(this.aquaparkGroup, 13.4, 4.3, 0.3, -3.3, -2.1, 4.55, poolWallMat);
    // Underwater glow strips & playful diving rings at pool bottom
    this.addBox(this.aquaparkGroup, 12.2, 0.14, 0.14, -3.3, -2.2, -7.78, glowCyan);
    this.addBox(this.aquaparkGroup, 12.2, 0.14, 0.14, -3.3, -2.2, 4.38, glowCyan);
    const diveRingGeo = new THREE.TorusGeometry(0.95, 0.08, 10, 24);
    this.disposables.push(diveRingGeo);
    for (const [rx, rz] of [
      [-5.6, -2.4],
      [-2.2, -4.1],
      [-0.6, -0.8],
    ]) {
      const ring = new THREE.Mesh(diveRingGeo, glowAmber);
      ring.position.set(rx, -2.85, rz);
      ring.rotation.y = rx * 0.4;
      this.aquaparkGroup.add(ring);
    }
    // Walk-in shallow steps at SE corner of deep pool (x: 0.4..3.1, z: 2.3..4.3)
    for (let st = 0; st < 4; st++) {
      this.addBox(this.aquaparkGroup, 2.6, 0.42, 0.55, 1.85, -0.35 - st * 0.42, 4.08 - st * 0.52, deckMat);
    }
    // Translucent water surface in Deep Pool
    this.addBox(this.aquaparkGroup, 13.0, 0.04, 12.2, -3.3, -0.15, -1.7, waterMat);

    // Splash Landing Pool basin (4.5..11.2, -3.5..3.8, depth -1.65)
    this.addBox(this.aquaparkGroup, 7.0, 0.3, 7.6, 7.85, -1.8, 0.15, poolFloorMat);
    this.addBox(this.aquaparkGroup, 0.3, 1.8, 7.5, 4.35, -0.9, 0.15, poolWallMat);
    this.addBox(this.aquaparkGroup, 0.3, 1.8, 7.5, 11.35, -0.9, 0.15, poolWallMat);
    this.addBox(this.aquaparkGroup, 7.0, 1.8, 0.3, 7.85, -0.9, -3.65, poolWallMat);
    this.addBox(this.aquaparkGroup, 7.0, 1.8, 0.3, 7.85, -0.9, 3.95, poolWallMat);
    this.addBox(this.aquaparkGroup, 6.7, 0.04, 7.3, 7.85, -0.15, 0.15, waterMat);

    // Pool ladders (vertical steel rails & rungs leading out of the pools)
    for (const [lx, lz, ladderH] of [
      [-9.65, -1.5, 4.2],
      [3.15, -1.5, 4.2],
      [4.65, 0.0, 2.0],
      [11.15, 0.0, 2.0],
    ]) {
      this.addBox(this.aquaparkGroup, 0.04, ladderH, 0.04, lx - 0.12, ladderH * 0.5 - 0.5, lz, steelMat);
      this.addBox(this.aquaparkGroup, 0.04, ladderH, 0.04, lx + 0.12, ladderH * 0.5 - 0.5, lz, steelMat);
      for (let ry = -ladderH * 0.45; ry < ladderH * 0.45; ry += 0.35) {
        this.addBox(this.aquaparkGroup, 0.28, 0.04, 0.04, lx, ry, lz, steelMat);
      }
    }

    // Hall perimeter walls & glass dome skylight ceiling
    this.addBox(this.aquaparkGroup, 0.4, 10.6, 26.6, -14.5, 5.2, 0, wallMat);
    this.addBox(this.aquaparkGroup, 0.4, 10.6, 26.6, 14.5, 5.2, 0, wallMat);
    this.addBox(this.aquaparkGroup, 29.4, 2.2, 0.4, 0, 1.1, -13.1, wallMat);
    this.addBox(this.aquaparkGroup, 29.4, 1.6, 0.4, 0, 9.7, -13.1, wallMat);
    this.addBox(this.aquaparkGroup, 28.6, 6.8, 0.08, 0, 5.5, -13.05, this.skyViewMat);
    // Back wall (south) with Elevator Portal at x in [-1.5, 1.5], z = +13.0
    this.addBox(this.aquaparkGroup, 13.0, 10.6, 0.4, -8.0, 5.2, 13.0, wallMat);
    this.addBox(this.aquaparkGroup, 13.0, 10.6, 0.4, 8.0, 5.2, 13.0, wallMat);
    this.addBox(this.aquaparkGroup, 3.4, 7.4, 0.4, 0, 6.8, 13.0, wallMat);
    // Elevator metallic frame & glowing portal sign
    this.addBox(this.aquaparkGroup, 2.6, 2.9, 0.25, 0, 1.45, 12.92, steelMat);
    this.addBox(this.aquaparkGroup, 2.2, 2.6, 0.12, 0, 1.3, 12.78, glowCyan);
    this.addBox(this.aquaparkGroup, 2.8, 0.25, 0.28, 0, 3.1, 12.75, glowAmber);

    // Glass dome ceiling arches & translucent sky glass roof at y = 10.4
    this.addBox(this.aquaparkGroup, 28.8, 0.1, 26.0, 0, 10.45, 0, this.skyViewMat);
    for (const az of [-9.0, -3.0, 3.0, 9.0]) {
      this.addBox(this.aquaparkGroup, 28.8, 0.36, 0.36, 0, 10.3, az, steelMat);
    }

    // Spiral Water Slide & Access Platform (slide deck entrance at (8.0, 0, -5.2))
    this.addBox(this.aquaparkGroup, 3.8, 6.7, 3.8, 9.2, 3.35, -8.2, steelMat);
    this.addBox(this.aquaparkGroup, 4.2, 0.22, 4.2, 9.2, 6.75, -8.2, woodMat);
    this.addBox(this.aquaparkGroup, 1.6, 0.14, 1.6, 8.0, 0.08, -5.2, glowCyan);
    this.aquaparkObstacles.push({ x: 9.2, z: -8.2, halfW: 2.0, halfD: 2.0, height: 7.0 });

    const slidePts = [
      new THREE.Vector3(8.9, 6.75, -7.6),
      new THREE.Vector3(11.9, 5.55, -5.8),
      new THREE.Vector3(12.2, 4.05, -2.2),
      new THREE.Vector3(9.4, 2.45, -0.5),
      new THREE.Vector3(6.6, 1.15, 0.6),
      new THREE.Vector3(7.6, -0.15, 2.0),
    ];
    this.aquaparkSlideCurve = new THREE.CatmullRomCurve3(slidePts);
    const tubeGeo = new THREE.TubeGeometry(this.aquaparkSlideCurve, 56, 0.68, 12, false);
    this.disposables.push(tubeGeo);
    const tubeMesh = new THREE.Mesh(tubeGeo, slideMat);
    this.aquaparkGroup.add(tubeMesh);

    // Support pillars under slide turns
    for (const [px, ph, pz] of [
      [11.9, 5.4, -5.8],
      [12.2, 3.9, -2.2],
      [9.4, 2.3, -0.5],
    ]) {
      this.addBox(this.aquaparkGroup, 0.38, ph, 0.38, px, ph * 0.5, pz, steelMat);
      this.aquaparkObstacles.push({ x: px, z: pz, halfW: 0.4, halfD: 0.4, height: ph });
    }

    // Tropical Indoor Palms in planters
    const trunkGeo = new THREE.CylinderGeometry(0.14, 0.2, 3.2, 8);
    const leafGeo = new THREE.ConeGeometry(1.15, 0.5, 6);
    this.disposables.push(trunkGeo, leafGeo);
    for (const [px, pz] of [
      [-12.2, -9.8],
      [-12.2, 8.8],
      [12.2, 9.6],
      [-4.2, -10.5],
    ]) {
      this.addBox(this.aquaparkGroup, 1.2, 0.6, 1.2, px, 0.3, pz, woodMat);
      const trunk = new THREE.Mesh(trunkGeo, palmTrunkMat);
      trunk.position.set(px, 2.0, pz);
      this.aquaparkGroup.add(trunk);
      const crown = new THREE.Mesh(leafGeo, palmLeafMat);
      crown.position.set(px, 3.7, pz);
      this.aquaparkGroup.add(crown);
      this.aquaparkObstacles.push({ x: px, z: pz, halfW: 0.72, halfD: 0.72, height: 3.8 });
    }

    // Sun Loungers along West deck & South deck
    const loungerSpecs: { x: number; z: number; occupied: boolean }[] = [
      { x: -11.9, z: -4.2, occupied: true },
      { x: -11.9, z: -1.4, occupied: false },
      { x: -11.9, z: 1.4, occupied: true },
      { x: -11.9, z: 4.2, occupied: false },
      { x: -5.4, z: 7.4, occupied: false },
      { x: -3.2, z: 7.4, occupied: true },
    ];
    for (const l of loungerSpecs) {
      this.addBox(this.aquaparkGroup, 1.65, 0.28, 0.85, l.x, 0.14, l.z, woodMat);
      this.addBox(this.aquaparkGroup, 1.55, 0.12, 0.78, l.x, 0.34, l.z, cushionMat);
      this.addBox(this.aquaparkGroup, 0.5, 0.28, 0.78, l.x - 0.55, 0.48, l.z, cushionMat);
      this.aquaparkObstacles.push({ x: l.x, z: l.z, halfW: 0.9, halfD: 0.5, height: 0.8 });
      if (l.occupied) {
        const suitMat = new THREE.MeshStandardMaterial({
          color: l.z < 0 ? 0xf43f5e : 0x3b82f6,
          roughness: 0.6,
        });
        this.disposables.push(suitMat);
        const bodyGeo = new THREE.CapsuleGeometry(0.16, 0.65, 6, 8);
        const headGeo = new THREE.SphereGeometry(0.13, 10, 8);
        this.disposables.push(bodyGeo, headGeo);
        const b = new THREE.Mesh(bodyGeo, suitMat);
        b.rotation.z = Math.PI / 2;
        b.position.set(l.x + 0.15, 0.52, l.z);
        this.aquaparkGroup.add(b);
        const h = new THREE.Mesh(headGeo, skinMat);
        h.position.set(l.x - 0.45, 0.68, l.z);
        this.aquaparkGroup.add(h);
      }
    }

    this.aquaparkSeats.push(
      {
        id: 'aquapark_lounger_south',
        label: 'Присесть на шезлонг у бассейна',
        playerPos: new THREE.Vector3(-5.4, 0.85, 7.4),
        playerLookYaw: 0,
        companionPos: new THREE.Vector3(-6.4, 0, 7.4),
        companionYaw: 0,
        tableIndex: -1,
      },
      {
        id: 'aquapark_lounger_west',
        label: 'Отдохнуть на шезлонге',
        playerPos: new THREE.Vector3(-11.9, 0.85, -1.4),
        playerLookYaw: -Math.PI / 2,
        companionPos: new THREE.Vector3(-11.9, 0, -2.4),
        companionYaw: -Math.PI / 2,
        tableIndex: -1,
      },
    );

    // Animated NPC Swimmers inside Deep Pool & Splash Pool
    const swimHeadGeo = new THREE.SphereGeometry(0.14, 10, 8);
    const swimTorsoGeo = new THREE.CapsuleGeometry(0.17, 0.42, 6, 8);
    const swimArmGeo = new THREE.CapsuleGeometry(0.055, 0.34, 4, 6);
    this.disposables.push(swimHeadGeo, swimTorsoGeo, swimArmGeo);
    const swimmerDefs = [
      { cx: -5.4, cz: -3.2, rx: 2.6, rz: 2.2, speed: 0.48, color: 0xef4444 },
      { cx: -2.0, cz: -0.6, rx: 3.1, rz: 1.8, speed: -0.42, color: 0xf59e0b },
      { cx: -6.8, cz: 1.4, rx: 1.9, rz: 1.6, speed: 0.56, color: 0xec4899 },
      { cx: -1.4, cz: -4.8, rx: 2.4, rz: 1.5, speed: -0.52, color: 0x10b981 },
      { cx: 8.2, cz: 0.2, rx: 1.8, rz: 1.9, speed: 0.62, color: 0x8b5cf6 },
    ];
    for (let i = 0; i < swimmerDefs.length; i++) {
      const d = swimmerDefs[i];
      const suitM = new THREE.MeshStandardMaterial({ color: d.color, roughness: 0.5 });
      this.disposables.push(suitM);
      const sg = new THREE.Group();
      const torso = new THREE.Mesh(swimTorsoGeo, suitM);
      torso.rotation.x = Math.PI * 0.44;
      sg.add(torso);
      const head = new THREE.Mesh(swimHeadGeo, skinMat);
      head.position.set(0, 0.16, -0.34);
      sg.add(head);
      const leftArm = new THREE.Mesh(swimArmGeo, skinMat);
      leftArm.position.set(-0.22, 0.04, -0.1);
      sg.add(leftArm);
      const rightArm = new THREE.Mesh(swimArmGeo, skinMat);
      rightArm.position.set(0.22, 0.04, -0.1);
      sg.add(rightArm);
      sg.position.set(d.cx, -0.25, d.cz);
      this.aquaparkGroup.add(sg);
      this.aquaparkSwimmers.push({
        group: sg,
        leftArm,
        rightArm,
        cx: d.cx,
        cz: d.cz,
        rx: d.rx,
        rz: d.rz,
        speed: d.speed,
        phase: i * 1.4,
      });
    }

    // Animated NPC Slide Riders sliding down the spiral tube!
    const riderColors = [0xf43f5e, 0xfbbf24, 0x34d399];
    for (let i = 0; i < riderColors.length; i++) {
      const rm = new THREE.MeshStandardMaterial({ color: riderColors[i], roughness: 0.5 });
      this.disposables.push(rm);
      const rg = new THREE.Group();
      const body = new THREE.Mesh(swimTorsoGeo, rm);
      body.rotation.x = Math.PI * 0.35;
      rg.add(body);
      const head = new THREE.Mesh(swimHeadGeo, skinMat);
      head.position.set(0, 0.25, 0.12);
      rg.add(head);
      this.aquaparkGroup.add(rg);
      this.aquaparkSlideRiders.push({
        group: rg,
        phase: i / riderColors.length,
        speed: 0.16 + i * 0.02,
      });
    }
  }

  public setMode(mode: InteriorMode): void {
    this.group.visible = mode !== 'none';
    this.cafeGroup.visible = mode === 'cafe';
    this.hotelGroup.visible = mode === 'hotel';
    this.observatoryGroup.visible = mode === 'observatory';
    this.serbosGroup.visible = mode === 'serbos';
    this.aquaparkGroup.visible = mode === 'aquapark';
    if (mode !== 'cafe') {
      for (const cg of this.cafeCoffeeGroups) {
        cg.visible = false;
      }
    }
    if (mode !== 'serbos') {
      this.serbosCoffeeGroup.visible = false;
    }
  }

  public animate(elapsed: number): void {
    if (this.observatoryGroup.visible) {
      for (const op of this.orreryPlanets) {
        op.pivot.rotation.y = elapsed * op.speed;
      }
    }
    if (this.serbosGroup.visible) {
      this.adamchikGroup.position.y = 1.12 + Math.sin(elapsed * 2.4) * 0.06;
      this.adamchikGroup.rotation.y = Math.sin(elapsed * 0.8) * 0.38 - 0.35;
      if (this.adamchikHalo) {
        this.adamchikHalo.rotation.z = elapsed * 1.6;
        this.adamchikHalo.rotation.x = Math.PI / 2 + Math.sin(elapsed * 1.3) * 0.16;
      }
    }
    if (this.aquaparkGroup.visible) {
      for (let i = 0; i < this.aquaparkSwimmers.length; i++) {
        const s = this.aquaparkSwimmers[i];
        const a = elapsed * s.speed + s.phase;
        const nx = s.cx + Math.cos(a) * s.rx;
        const nz = s.cz + Math.sin(a) * s.rz;
        const vx = -Math.sin(a) * s.rx * s.speed;
        const vz = Math.cos(a) * s.rz * s.speed;
        s.group.position.set(nx, -0.24 + Math.sin(elapsed * 3.0 + i) * 0.04, nz);
        s.group.rotation.y = Math.atan2(-vx, -vz);
        s.leftArm.rotation.x = Math.sin(elapsed * 5.2 + i) * 1.1;
        s.rightArm.rotation.x = -Math.sin(elapsed * 5.2 + i) * 1.1;
      }
      if (this.aquaparkSlideCurve) {
        for (let i = 0; i < this.aquaparkSlideRiders.length; i++) {
          const r = this.aquaparkSlideRiders[i];
          const t = (elapsed * r.speed + r.phase) % 1;
          const pt = this.aquaparkSlideCurve.getPointAt(t);
          const tan = this.aquaparkSlideCurve.getTangentAt(t);
          r.group.position.copy(pt);
          r.group.position.y += 0.14;
          r.group.rotation.y = Math.atan2(tan.x, tan.z);
        }
      }
    }
  }

  public setCoffeeServed(tableIdx: number, served: boolean): void {
    if (tableIdx >= 0 && tableIdx < this.cafeCoffeeGroups.length) {
      this.cafeCoffeeGroups[tableIdx].visible = served;
    }
  }

  public setSerbosCoffeeServed(served: boolean): void {
    this.serbosCoffeeGroup.visible = served;
  }

  public isNearAdamchik(x: number, z: number): boolean {
    return Math.hypot(x - 2.8, z - -2.5) < 3.1;
  }

  public isNearSerbosTable(x: number, z: number): boolean {
    return Math.hypot(x - -0.6, z - -1.3) < 3.2;
  }

  public getAquaparkWaterSlideCurve(): THREE.CatmullRomCurve3 | null {
    return this.aquaparkSlideCurve;
  }

  public isNearAquaparkSlide(x: number, z: number): boolean {
    return Math.hypot(x - 8.0, z - -5.2) < 3.0;
  }

  public isNearAquaparkElevator(x: number, z: number): boolean {
    return Math.hypot(x, z - 11.4) < 3.0;
  }

  public fillAquaparkWaterInfo(x: number, z: number, out: WaterSample): WaterSample {
    const inDeep =
      x >= DEEP_POOL.minX &&
      x <= DEEP_POOL.maxX &&
      z >= DEEP_POOL.minZ &&
      z <= DEEP_POOL.maxZ;
    if (inDeep) {
      let bedY = DEEP_POOL.bedY;
      // Gentle shallow walk-in stairs at SE corner of deep pool
      if (x >= 0.4 && x <= 3.2 && z >= 2.2 && z <= 4.4) {
        const rampT = THREE.MathUtils.clamp((4.4 - z) / 2.2, 0, 1);
        bedY = THREE.MathUtils.lerp(-0.25, DEEP_POOL.bedY, rampT);
      }
      out.inWater = true;
      out.waterSurfaceY = DEEP_POOL.surfaceY;
      out.bedY = bedY;
      out.depth = Math.max(0, DEEP_POOL.surfaceY - bedY);
      out.isBeach = false;
      return out;
    }

    const inSplash =
      x >= SPLASH_POOL.minX &&
      x <= SPLASH_POOL.maxX &&
      z >= SPLASH_POOL.minZ &&
      z <= SPLASH_POOL.maxZ;
    if (inSplash) {
      out.inWater = true;
      out.waterSurfaceY = SPLASH_POOL.surfaceY;
      out.bedY = SPLASH_POOL.bedY;
      out.depth = Math.max(0, SPLASH_POOL.surfaceY - SPLASH_POOL.bedY);
      out.isBeach = false;
      return out;
    }

    out.inWater = false;
    out.waterSurfaceY = -0.15;
    out.bedY = 0;
    out.depth = 0;
    out.isBeach = false;
    return out;
  }

  public updateAtmosphere(
    mode: InteriorMode,
    horizonColor: THREE.Color,
    nightFactor: number,
    themeHex: string,
    sleepFade: number,
  ): void {
    if (mode === 'none') return;
    const awakeMul = Math.max(0.12, 1 - sleepFade * 0.85);
    this.skyViewMat.color.copy(horizonColor);
    this.skyViewMat.opacity = 0.1 + (1 - nightFactor) * 0.1;

    if (mode === 'cafe') {
      this.interiorKeyLight.color.set('#ffe4bc');
      this.interiorKeyLight.intensity = 3.2;
      this.interiorFillLight.intensity = 1.4;
    } else if (mode === 'serbos') {
      this.interiorKeyLight.color.set('#ffe0b5');
      this.interiorKeyLight.intensity = 3.35;
      this.interiorFillLight.intensity = 1.5;
    } else if (mode === 'observatory') {
      this.interiorKeyLight.color.set('#bae6fd');
      this.interiorKeyLight.intensity = 2.4;
      this.interiorFillLight.intensity = 1.3;
    } else if (mode === 'aquapark') {
      this.interiorKeyLight.color.set('#d8f3ff');
      this.interiorKeyLight.intensity = 3.8 - nightFactor * 0.4;
      this.interiorFillLight.intensity = 2.1;
      if (this.aquaparkWaterMat) {
        this.aquaparkWaterMat.emissiveIntensity = 0.28 + nightFactor * 0.25;
      }
    } else {
      this.interiorKeyLight.color.set('#ffd9b3');
      this.interiorKeyLight.intensity = (2.1 - nightFactor * 0.5) * awakeMul;
      this.interiorFillLight.intensity = 1.1 * awakeMul;
      this.hotelLampLight.intensity = (1.6 + nightFactor * 1.1) * awakeMul;
      this.hotelCoveMat.color.set(themeHex).multiplyScalar(0.55 + 0.45 * awakeMul);
    }
  }

  public clampPlayerPosition(mode: InteriorMode, pos: THREE.Vector3): void {
    const b =
      mode === 'cafe'
        ? CAFE_BOUNDS
        : mode === 'observatory'
          ? OBS_BOUNDS
          : mode === 'serbos'
            ? SERBOS_BOUNDS
            : mode === 'aquapark'
              ? AQUAPARK_BOUNDS
              : HOTEL_BOUNDS;
    pos.x = THREE.MathUtils.clamp(pos.x, b.minX, b.maxX);
    pos.z = THREE.MathUtils.clamp(pos.z, b.minZ, b.maxZ);
  }

  public getObstacles(mode: InteriorMode): BuildingFootprint[] {
    if (mode === 'cafe') return this.cafeObstacles;
    if (mode === 'observatory') return this.obsObstacles;
    if (mode === 'serbos') return this.serbosObstacles;
    if (mode === 'aquapark') return this.aquaparkObstacles;
    return this.hotelObstacles;
  }

  public getNearestSeat(mode: InteriorMode, x: number, z: number): InteriorSeatAnchor | null {
    const list =
      mode === 'cafe'
        ? this.cafeSeats
        : mode === 'observatory'
          ? this.obsSeats
          : mode === 'serbos'
            ? this.serbosSeats
            : mode === 'aquapark'
              ? this.aquaparkSeats
              : this.hotelSeats;
    let best: InteriorSeatAnchor | null = null;
    let bestDist = 2.55;
    for (const s of list) {
      const d = Math.hypot(s.playerPos.x - x, s.playerPos.z - z);
      if (d < bestDist) {
        bestDist = d;
        best = s;
      }
    }
    return best;
  }

  public isNearBed(mode: InteriorMode, x: number, z: number): boolean {
    if (mode !== 'hotel') return false;
    return Math.hypot(x - 2.4, z - 1.45) < 2.95;
  }

  public getBedAnchor(): InteriorBedAnchor {
    return this.hotelBed;
  }

  public getEntrySpawn(mode: InteriorMode): { playerPos: THREE.Vector3; companionPos: THREE.Vector3; heading: number } {
    if (mode === 'cafe') {
      return {
        playerPos: new THREE.Vector3(0, 0, 4.1),
        companionPos: new THREE.Vector3(0.9, 0, 4.4),
        heading: 0,
      };
    }
    if (mode === 'serbos') {
      return {
        playerPos: new THREE.Vector3(0, 0, 3.8),
        companionPos: new THREE.Vector3(0.9, 0, 4.05),
        heading: 0,
      };
    }
    if (mode === 'observatory') {
      return {
        playerPos: new THREE.Vector3(0, 0, 4.2),
        companionPos: new THREE.Vector3(0.85, 0, 4.45),
        heading: 0,
      };
    }
    if (mode === 'aquapark') {
      return {
        playerPos: new THREE.Vector3(0, 0, 10.6),
        companionPos: new THREE.Vector3(1.0, 0, 10.8),
        heading: 0,
      };
    }
    return {
      playerPos: new THREE.Vector3(-0.3, 0, 3.8),
      companionPos: new THREE.Vector3(0.65, 0, 4.0),
      heading: 0,
    };
  }

  public isNearExitDoor(mode: InteriorMode, x: number, z: number): boolean {
    if (mode === 'aquapark') {
      return this.isNearAquaparkElevator(x, z);
    }
    const exitZ = mode === 'cafe' ? 5.1 : mode === 'observatory' ? 5.2 : mode === 'serbos' ? 4.9 : 4.7;
    return Math.abs(x) < 1.5 && z > exitZ - 0.85;
  }

  public dispose(): void {
    for (const d of this.disposables) {
      d.dispose();
    }
  }
}
