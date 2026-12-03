import * as THREE from 'three';
import { getActiveSpacePlanets, getPlanetConfig, type PlanetConfig } from './planets';
import { WATER_SURFACE_Y, type WaterSample } from './world';
import type {
  ControlInputs,
  PlanetId,
  VehicleFlightState,
  VehicleTypeId,
  WeatherMode,
} from '../types/simulation';

export interface BuildingFootprint {
  x: number;
  z: number;
  halfW: number;
  halfD: number;
  height: number;
}

const _spaceDir = new THREE.Vector3();
const _toPlanet = new THREE.Vector3();
const _carWater: WaterSample = {
  inWater: false,
  waterSurfaceY: WATER_SURFACE_Y,
  bedY: 0,
  depth: 0,
  isBeach: false,
  waterKind: 'none',
};
const _walkWater: WaterSample = {
  inWater: false,
  waterSurfaceY: WATER_SURFACE_Y,
  bedY: 0,
  depth: 0,
  isBeach: false,
  waterKind: 'none',
};
const _compWater: WaterSample = {
  inWater: false,
  waterSurfaceY: WATER_SURFACE_Y,
  bedY: 0,
  depth: 0,
  isBeach: false,
  waterKind: 'none',
};

export class VehiclePhysics {
  public readonly position = new THREE.Vector3(0, 0, 0);
  public readonly spacePos = new THREE.Vector3(0, 260, 0);
  public activePlanetId: PlanetId = 'coruscant';
  public vehicleId: VehicleTypeId = 'coupe';

  public heading = 0;
  public spacePitch = 0.08;
  public forwardSpeed = 0;
  public spaceSpeed = 0;
  public lateralSpeed = 0;
  public verticalSpeed = 0;
  public pitch = 0;
  public roll = 0;
  public steerAngle = 0;
  public suspensionHeave = 0;
  public flightState: VehicleFlightState = 'road';
  public targetFlightAltitude = 104;
  public spaceFactor = 0;

  public isWalking = false;
  public activeFloorY = 0;
  public walkClampRect: { x: number; z: number; halfW: number; halfD: number } | null = null;
  public readonly walkerPos = new THREE.Vector3();
  public walkerHeading = 0;
  public walkerPitch = 0;
  public walkBob = 0;
  public readonly companionPos = new THREE.Vector3();
  public companionHeading = 0;
  public companionMoveSpeed = 0;
  public boostTimer = 0;
  private jumpVerticalSpeed = 0;
  private companionJumpSpeed = 0;

  public isOverWater = false;
  public isUnderwater = false;
  public underwaterDepthM = 0;
  public isSwimming = false;
  public companionIsSwimming = false;

  public orbitTheta = 0.55;
  public orbitElev = 0.62;
  public orbitDistFactor = 2.0;
  public selectedLandingSiteId: string | null = null;

  private prevForwardSpeed = 0;
  private distanceTraveled = 0;
  private heaveVel = 0;
  private pitchVel = 0;
  private rollVel = 0;
  private onPlanetSwitch?: (planetId: PlanetId, centerX?: number, centerZ?: number) => void;

  public triggerBoost(): void {
    this.boostTimer = 4.0;
  }

  public setOnPlanetSwitch(
    cb: (planetId: PlanetId, centerX?: number, centerZ?: number) => void,
  ): void {
    this.onPlanetSwitch = cb;
  }

  public exitVehicle(options?: {
    allowHoverExit?: boolean;
    floorY?: number;
    clampRect?: { x: number; z: number; halfW: number; halfD: number } | null;
  }): boolean {
    const canHoverExit = Boolean(options?.allowHoverExit) && this.flightState === 'flight';
    if ((this.flightState !== 'road' && !canHoverExit) || this.isWalking) {
      return false;
    }
    this.forwardSpeed = 0;
    this.lateralSpeed = 0;
    this.verticalSpeed = 0;
    this.pitch = 0;
    this.roll = 0;
    this.steerAngle = 0;
    this.suspensionHeave = 0;
    this.heaveVel = 0;
    this.pitchVel = 0;
    this.rollVel = 0;

    this.activeFloorY = options?.floorY ?? 0;
    this.walkClampRect = options?.clampRect ? { ...options.clampRect } : null;

    const cosH = Math.cos(this.heading);
    const sinH = Math.sin(this.heading);
    // Step out onto the street, field, or rooftop club deck beside the left (driver) door
    this.walkerPos.set(
      this.position.x - cosH * 1.72,
      this.activeFloorY,
      this.position.z + sinH * 1.72,
    );
    // Companion steps out on the passenger side beside the front door
    this.companionPos.set(
      this.position.x + cosH * 1.85 - sinH * 0.4,
      this.activeFloorY,
      this.position.z - sinH * 1.85 - cosH * 0.4,
    );
    if (this.walkClampRect) {
      const r = this.walkClampRect;
      this.walkerPos.x = THREE.MathUtils.clamp(this.walkerPos.x, r.x - r.halfW, r.x + r.halfW);
      this.walkerPos.z = THREE.MathUtils.clamp(this.walkerPos.z, r.z - r.halfD, r.z + r.halfD);
      this.companionPos.x = THREE.MathUtils.clamp(this.companionPos.x, r.x - r.halfW, r.x + r.halfW);
      this.companionPos.z = THREE.MathUtils.clamp(this.companionPos.z, r.z - r.halfD, r.z + r.halfD);
    }
    this.walkerHeading = this.heading;
    this.companionHeading = this.heading;
    this.companionMoveSpeed = 0;
    this.walkerPitch = 0;
    this.walkBob = 0;
    this.isWalking = true;
    return true;
  }

  public enterVehicle(): boolean {
    if (!this.isWalking) return false;
    this.isWalking = false;
    this.isSwimming = false;
    this.companionIsSwimming = false;
    this.activeFloorY = 0;
    this.walkClampRect = null;
    this.walkBob = 0;
    this.forwardSpeed = 0;
    this.lateralSpeed = 0;
    this.heaveVel = 0;
    this.pitchVel = 0;
    this.rollVel = 0;
    if (this.flightState === 'flight') {
      this.targetFlightAltitude =
        this.isUnderwater || this.position.y < WATER_SURFACE_Y
          ? this.position.y
          : Math.max(2.5, this.position.y);
    }
    return true;
  }

  public toggleFlight(): void {
    if (
      this.isWalking ||
      this.flightState === 'space' ||
      this.flightState === 'orbit' ||
      this.flightState === 'launching' ||
      this.flightState === 'launching_orbit' ||
      this.flightState === 'entering'
    ) {
      return;
    }
    if (this.flightState === 'road' || this.flightState === 'descending') {
      this.flightState = 'ascending';
      this.targetFlightAltitude = 104;
      if (this.forwardSpeed < 16) {
        this.forwardSpeed = Math.max(this.forwardSpeed, 16);
      }
    } else if (this.flightState === 'ascending' || this.flightState === 'flight') {
      this.flightState = 'descending';
    }
  }

  public launchToOrbit(): void {
    if (this.isWalking) return;
    if (this.flightState !== 'ascending' && this.flightState !== 'flight') return;
    this.flightState = 'launching_orbit';
    if (this.forwardSpeed < 40) {
      this.forwardSpeed = 40;
    }
  }

  public launchToSpace(): void {
    if (this.isWalking) return;
    if (this.flightState === 'orbit') {
      this.launchFromOrbitToSpace();
      return;
    }
    if (this.flightState !== 'ascending' && this.flightState !== 'flight') return;
    this.flightState = 'launching';
    if (this.forwardSpeed < 42) {
      this.forwardSpeed = 42;
    }
  }

  public launchFromOrbitToSpace(): void {
    if (this.isWalking || this.flightState !== 'orbit') return;
    const planet = getPlanetConfig(this.activePlanetId);
    _toPlanet.subVectors(this.spacePos, planet.spacePos);
    if (_toPlanet.lengthSq() < 1) {
      _toPlanet.set(0.4, 0.5, 0.8);
    }
    _toPlanet.normalize();
    const exitDist = planet.radius * 2.28;
    this.spacePos.copy(planet.spacePos).addScaledVector(_toPlanet, exitDist);
    // Face directly TOWARD the planet while undocking backwards so it stays framed in front of the windshield
    const horiz = Math.max(0.001, Math.hypot(_toPlanet.x, _toPlanet.z));
    this.heading = Math.atan2(_toPlanet.x, _toPlanet.z);
    this.spacePitch = THREE.MathUtils.clamp(Math.atan2(-_toPlanet.y, horiz) * 0.85, -0.75, 0.75);
    this.pitch = this.spacePitch;
    this.spaceSpeed = -86;
    this.forwardSpeed = -86;
    this.flightState = 'space';
    this.spaceFactor = 1;
  }

  public enterPlanetOrbit(planet: PlanetConfig, defaultSiteId: string | null = null): void {
    if (this.flightState !== 'space') return;
    this.activePlanetId = planet.id;
    this.onPlanetSwitch?.(planet.id, 0, 0);

    const dx = this.spacePos.x - planet.spacePos.x;
    const dy = this.spacePos.y - planet.spacePos.y;
    const dz = this.spacePos.z - planet.spacePos.z;
    const dist = Math.max(1, Math.hypot(dx, dy, dz));
    this.orbitTheta = Math.atan2(dx, dz);
    const rawElev = Math.asin(THREE.MathUtils.clamp(dy / dist, -0.9, 0.9));
    this.orbitElev = THREE.MathUtils.clamp(rawElev, planet.isFlatDome ? 0.44 : 0.28, 1.25);
    this.orbitDistFactor = planet.isFlatDome ? 1.96 : 2.02;
    this.selectedLandingSiteId = defaultSiteId;

    const r = planet.radius * this.orbitDistFactor;
    const cosE = Math.cos(this.orbitElev);
    const ox = Math.sin(this.orbitTheta) * cosE * r;
    const oy = Math.sin(this.orbitElev) * r;
    const oz = Math.cos(this.orbitTheta) * cosE * r;
    this.spacePos.set(planet.spacePos.x + ox, planet.spacePos.y + oy, planet.spacePos.z + oz);
    this.heading = Math.atan2(ox, oz);
    this.pitch = Math.atan2(-oy, Math.max(0.001, Math.hypot(ox, oz))) + 0.12;
    this.spaceSpeed = 38;
    this.forwardSpeed = 38;
    this.flightState = 'orbit';
    this.spaceFactor = 1;
  }

  public descendToSite(x: number, z: number, lookAtX?: number, lookAtZ?: number): void {
    if (this.flightState !== 'orbit' && this.flightState !== 'space') return;
    this.onPlanetSwitch?.(this.activePlanetId, x, z);
    this.position.set(x, 250, z);
    this.targetFlightAltitude = 92;
    this.forwardSpeed = 26;
    this.verticalSpeed = -42;
    if (lookAtX !== undefined && lookAtZ !== undefined) {
      const dx = lookAtX - x;
      const dz = lookAtZ - z;
      this.heading = Math.hypot(dx, dz) > 0.5 ? Math.atan2(-dx, -dz) : 0;
    } else {
      this.heading = 0;
    }
    this.spacePitch = 0;
    this.pitch = -0.18;
    this.flightState = 'entering';
  }

  public enterPlanet(planet: PlanetConfig): void {
    this.enterPlanetOrbit(planet);
  }

  public update(
    dt: number,
    inputs: ControlInputs,
    weather: WeatherMode,
    elapsed: number,
    nearbyBuildings: BuildingFootprint[],
    canWalkAt?: (x: number, z: number) => boolean,
    options?: {
      holdHands?: boolean;
      freezeWalking?: boolean;
      skipCarCollision?: boolean;
      clampWalkBounds?: (pos: THREE.Vector3) => void;
      engineRunning?: boolean;
      offRoad?: boolean;
      winterSnow?: boolean;
      autopilotActive?: boolean;
      waterSampleFn?: (x: number, z: number, out: WaterSample) => WaterSample;
      isBridgeFn?: (x: number, z: number) => boolean;
    },
  ): void {
    const delta = Math.min(dt, 0.05);
    const engineRunning = options?.engineRunning ?? true;

    if (this.isWalking) {
      this.isOverWater = false;
      if (!options?.freezeWalking) {
        this.updateWalking(delta, inputs, elapsed, nearbyBuildings, canWalkAt, options);
      }
      return;
    }

    if (this.flightState === 'space') {
      this.isOverWater = false;
      this.isUnderwater = false;
      this.underwaterDepthM = 0;
      this.isSwimming = false;
      this.companionIsSwimming = false;
      this.updateSpacePhysics(delta, inputs, elapsed, engineRunning);
      return;
    }

    if (this.flightState === 'orbit') {
      this.isOverWater = false;
      this.isUnderwater = false;
      this.underwaterDepthM = 0;
      this.isSwimming = false;
      this.companionIsSwimming = false;
      this.updateOrbitPhysics(delta, inputs, elapsed, engineRunning);
      return;
    }

    const wPre = options?.waterSampleFn
      ? options.waterSampleFn(this.position.x, this.position.z, _carWater)
      : null;
    const onBridgePre = Boolean(wPre && options?.isBridgeFn?.(this.position.x, this.position.z));
    const underwaterPre = Boolean(
      wPre?.inWater && !onBridgePre && this.position.y < WATER_SURFACE_Y - 0.1,
    );

    if (!engineRunning || inputs.brake) {
      this.boostTimer = 0;
    } else if (this.boostTimer > 0) {
      this.boostTimer = Math.max(0, this.boostTimer - delta);
    }

    const boostActive = engineRunning && (this.boostTimer > 0 || inputs.boost);
    const throttleOn = engineRunning && inputs.throttle;
    const isRoad = this.flightState === 'road';
    const wetFactor = weather === 'rain' ? 0.42 : weather === 'storm' ? 0.68 : 0;
    const snowFactor = weather === 'snow' || options?.winterSnow ? 0.52 : 0;
    const offRoadFactor = isRoad && options?.offRoad ? 1.0 : 0.0;
    const absPreSpeed = Math.abs(this.forwardSpeed);
    const hydroplane = isRoad ? wetFactor * THREE.MathUtils.clamp((absPreSpeed - 34) / 38, 0, 1) : 0;

    const baseRoadMax = offRoadFactor > 0 ? 54 : 68;
    const boostRoadMax = offRoadFactor > 0 ? 82 : 98;
    const maxForward = isRoad
      ? boostActive
        ? boostRoadMax
        : baseRoadMax
      : this.flightState === 'launching' || this.flightState === 'launching_orbit'
        ? 135
        : underwaterPre
          ? boostActive
            ? 62
            : 42
          : boostActive
            ? 126
            : 86;
    const maxReverse = isRoad ? -16 : underwaterPre ? -12 : 0;

    const speedRatio = Math.abs(this.forwardSpeed) / maxForward;
    const torqueCurve = Math.max(0.25, 1.0 - speedRatio * 0.64);
    const accelBase = boostActive ? 46 : 24;
    const engineAccel = accelBase * torqueCurve * (1 - offRoadFactor * 0.14);
    const brakeDecel = (isRoad ? 34 : 28) * (1 - wetFactor * 0.12 - snowFactor * 0.16);

    let longitudinalAccel = 0;

    if (
      throttleOn ||
      boostActive ||
      this.flightState === 'launching' ||
      this.flightState === 'launching_orbit'
    ) {
      if (this.forwardSpeed < 0) {
        longitudinalAccel = brakeDecel;
      } else {
        longitudinalAccel = engineAccel * (1 - Math.pow(speedRatio, 2.2));
      }
    } else if (inputs.brake) {
      if (this.forwardSpeed > 0.6) {
        longitudinalAccel = -brakeDecel;
      } else if ((isRoad || underwaterPre) && engineRunning) {
        longitudinalAccel = -12;
      } else {
        this.forwardSpeed = THREE.MathUtils.damp(this.forwardSpeed, 0, 6, delta);
      }
    }

    const aeroDrag =
      ((isRoad ? 0.0011 : 0.0007) + hydroplane * 0.00085) *
      this.forwardSpeed *
      Math.abs(this.forwardSpeed);
    const rollingDrag = isRoad
      ? Math.sign(this.forwardSpeed) *
        (Math.abs(this.forwardSpeed) > 0.2 ? 0.75 + offRoadFactor * 1.45 + snowFactor * 0.45 : 0)
      : this.forwardSpeed * 0.04;

    this.forwardSpeed += (longitudinalAccel - aeroDrag - rollingDrag) * delta;
    if (!inputs.throttle && !boostActive && !inputs.brake && this.flightState !== 'launching' && Math.abs(this.forwardSpeed) < 0.15) {
      this.forwardSpeed = 0;
    }
    this.forwardSpeed = THREE.MathUtils.clamp(this.forwardSpeed, maxReverse, maxForward);

    const netLongAccel = (this.forwardSpeed - this.prevForwardSpeed) / Math.max(0.001, delta);
    this.prevForwardSpeed = this.forwardSpeed;

    const digitalSteer = (inputs.steerLeft ? 1 : 0) - (inputs.steerRight ? 1 : 0);
    const rawSteer = THREE.MathUtils.clamp(digitalSteer + inputs.steerAxis, -1, 1);
    const steerResponsiveness = isRoad ? 7.8 - snowFactor * 1.4 : 4.2;
    this.steerAngle = THREE.MathUtils.damp(this.steerAngle, rawSteer, steerResponsiveness, delta);

    if (isRoad) {
      const absSpeed = Math.abs(this.forwardSpeed);
      const lowSpeedFactor = THREE.MathUtils.clamp(absSpeed / 6, 0, 1);
      const highSpeedDamp = 1 / (1 + absSpeed * (0.022 + hydroplane * 0.008));
      const reverseSign = this.forwardSpeed >= -0.05 ? 1 : -1;
      const gripSteerScale = 1 - snowFactor * 0.12 - hydroplane * 0.14;
      const yawRate = this.steerAngle * 1.45 * gripSteerScale * lowSpeedFactor * highSpeedDamp * reverseSign;

      this.heading += yawRate * delta;

      const centripetal = this.forwardSpeed * yawRate;
      const targetSlip = centripetal * (0.045 + wetFactor * 0.08 + snowFactor * 0.095 + offRoadFactor * 0.05 + hydroplane * 0.06);
      const gripLambda = Math.max(3.2, 9.2 - wetFactor * 3.4 - snowFactor * 3.2 - offRoadFactor * 1.8 - hydroplane * 2.2);
      this.lateralSpeed = THREE.MathUtils.damp(this.lateralSpeed, targetSlip, gripLambda, delta);

      this.distanceTraveled += absSpeed * delta;
      const speedNorm = THREE.MathUtils.clamp(absSpeed / 25, 0, 1);
      const asphaltWave =
        (Math.sin(this.distanceTraveled * 0.16) * 0.012 +
          Math.sin(this.distanceTraveled * 0.43) * 0.005) *
        speedNorm;
      const offRoadBump =
        offRoadFactor *
        (Math.sin(this.distanceTraveled * 0.65) * 0.026 +
          Math.sin(this.distanceTraveled * 1.45) * 0.014) *
        speedNorm;
      const offRoadRoll =
        offRoadFactor * Math.sin(this.distanceTraveled * 0.85) * 0.014 * speedNorm;

      const targetHeave = asphaltWave + offRoadBump;
      const targetPitch = THREE.MathUtils.clamp(netLongAccel * 0.0024, -0.052, 0.052);
      const targetRoll = THREE.MathUtils.clamp(-centripetal * 0.0034 + offRoadRoll, -0.068, 0.068);

      // Second-order spring-damper chassis suspension
      this.heaveVel += ((targetHeave - this.suspensionHeave) * 145 - this.heaveVel * 18) * delta;
      this.suspensionHeave = THREE.MathUtils.clamp(this.suspensionHeave + this.heaveVel * delta, -0.22, 0.18);

      this.pitchVel += ((targetPitch - this.pitch) * 110 - this.pitchVel * 15) * delta;
      this.pitch += this.pitchVel * delta;

      this.rollVel += ((targetRoll - this.roll) * 115 - this.rollVel * 15.5) * delta;
      this.roll += this.rollVel * delta;
    } else {
      const yawRate = this.steerAngle * (0.58 + 0.25 * Math.min(1, this.forwardSpeed / 40));
      this.heading += yawRate * delta;
      this.lateralSpeed = THREE.MathUtils.damp(this.lateralSpeed, 0, 5, delta);

      const gustStrength =
        !options?.autopilotActive && this.flightState === 'flight'
          ? weather === 'storm'
            ? 1.0
            : weather === 'rain'
              ? 0.4
              : 0
          : 0;
      const gustRoll = gustStrength * Math.sin(elapsed * 1.35) * 0.045;
      const gustHeave = gustStrength * Math.cos(elapsed * 1.9) * 0.11;

      const bankTarget = this.steerAngle * 0.34 + gustRoll;
      this.rollVel += ((bankTarget - this.roll) * 65 - this.rollVel * 12) * delta;
      this.roll += this.rollVel * delta;

      if (this.flightState === 'flight') {
        const climbInput = THREE.MathUtils.clamp(
          (inputs.climb ? 1 : 0) - (inputs.descend ? 1 : 0) + (inputs.pitchAxis ?? 0),
          -1.6,
          1.6,
        );
        const minFlightAlt = wPre?.inWater && !onBridgePre ? wPre.bedY + 0.58 : 2.5;
        const altRate = underwaterPre ? 14 : 26;
        this.targetFlightAltitude = THREE.MathUtils.clamp(
          this.targetFlightAltitude + climbInput * altRate * delta,
          minFlightAlt,
          165,
        );
      }

      const cloudFloat = Math.sin(elapsed * 0.9) * 0.08 + Math.cos(elapsed * 0.47) * 0.05 + gustHeave;
      this.heaveVel += ((cloudFloat - this.suspensionHeave) * 45 - this.heaveVel * 10) * delta;
      this.suspensionHeave += this.heaveVel * delta;
    }

    if (this.flightState === 'ascending') {
      const altErr = this.targetFlightAltitude - this.position.y;
      const desiredVy = THREE.MathUtils.clamp(altErr * 0.95, 8, 34);
      this.verticalSpeed = THREE.MathUtils.damp(this.verticalSpeed, desiredVy, 3.2, delta);
      this.position.y += this.verticalSpeed * delta;

      const climbPitch = THREE.MathUtils.clamp(this.verticalSpeed * 0.0075, -0.05, 0.22);
      this.pitch = THREE.MathUtils.damp(this.pitch, climbPitch, 4.5, delta);

      if (Math.abs(altErr) < 2.2) {
        this.flightState = 'flight';
      }
    } else if (this.flightState === 'flight') {
      const altErr = this.targetFlightAltitude - this.position.y;
      const desiredVy = THREE.MathUtils.clamp(altErr * 1.4, -22, 22);
      this.verticalSpeed = THREE.MathUtils.damp(this.verticalSpeed, desiredVy, 4, delta);
      this.position.y += this.verticalSpeed * delta;

      if (wPre?.inWater && !onBridgePre) {
        const minBedY = wPre.bedY + 0.58;
        if (this.position.y < minBedY) {
          this.position.y = minBedY;
          if (this.verticalSpeed < 0) this.verticalSpeed = 0;
        }
      } else if (this.position.y < 0.45 && this.targetFlightAltitude < 1.8) {
        this.position.y = wPre?.isBeach ? wPre.bedY : 0;
        this.verticalSpeed = 0;
        this.flightState = 'road';
      }

      const flightPitch =
        THREE.MathUtils.clamp(this.verticalSpeed * 0.007, -0.15, 0.15) -
        THREE.MathUtils.clamp(netLongAccel * 0.0012, -0.04, 0.04);
      this.pitch = THREE.MathUtils.damp(this.pitch, flightPitch, 5, delta);
    } else if (this.flightState === 'launching_orbit') {
      const targetOrbitExitY = 395;
      const desiredVy = 68;
      this.verticalSpeed = THREE.MathUtils.damp(this.verticalSpeed, desiredVy, 2.5, delta);
      this.position.y += this.verticalSpeed * delta;
      this.pitch = THREE.MathUtils.damp(this.pitch, 0.32, 3.5, delta);

      if (this.position.y >= targetOrbitExitY) {
        const planet = getPlanetConfig(this.activePlanetId);
        this.orbitTheta = 0.55;
        this.orbitElev = planet.isFlatDome ? 0.68 : 0.58;
        this.orbitDistFactor = planet.isFlatDome ? 1.96 : 2.02;
        const r = planet.radius * this.orbitDistFactor;
        const cosE = Math.cos(this.orbitElev);
        const ox = Math.sin(this.orbitTheta) * cosE * r;
        const oy = Math.sin(this.orbitElev) * r;
        const oz = Math.cos(this.orbitTheta) * cosE * r;
        this.spacePos.set(planet.spacePos.x + ox, planet.spacePos.y + oy, planet.spacePos.z + oz);
        this.heading = Math.atan2(ox, oz);
        this.pitch = Math.atan2(-oy, Math.max(0.001, Math.hypot(ox, oz))) + 0.12;
        this.spaceSpeed = 36;
        this.forwardSpeed = 36;
        this.flightState = 'orbit';
        this.spaceFactor = 1;
        return;
      }
    } else if (this.flightState === 'launching') {
      const targetSpaceExitY = 420;
      const desiredVy = 72;
      this.verticalSpeed = THREE.MathUtils.damp(this.verticalSpeed, desiredVy, 2.4, delta);
      this.position.y += this.verticalSpeed * delta;
      this.pitch = THREE.MathUtils.damp(this.pitch, 0.34, 3.5, delta);

      if (this.position.y >= targetSpaceExitY) {
        const planet = getPlanetConfig(this.activePlanetId);
        // Transition smoothly above the planet's orbital horizon looking outward across the system
        this.spacePos.set(
          planet.spacePos.x,
          planet.spacePos.y + planet.radius + 95,
          planet.spacePos.z + 75,
        );
        this.spacePitch = 0.06;
        this.spaceSpeed = 115;
        this.flightState = 'space';
        this.spaceFactor = 1;
        return;
      }
    } else if (this.flightState === 'entering') {
      const altErr = this.targetFlightAltitude - this.position.y;
      const desiredVy = THREE.MathUtils.clamp(altErr * 0.65, -58, -14);
      this.verticalSpeed = THREE.MathUtils.damp(this.verticalSpeed, desiredVy, 2.8, delta);
      this.position.y += this.verticalSpeed * delta;
      this.pitch = THREE.MathUtils.damp(this.pitch, -0.22, 3.8, delta);

      if (this.position.y <= this.targetFlightAltitude + 4) {
        this.flightState = 'flight';
      }
    } else if (this.flightState === 'descending') {
      const hoverTargetY = wPre?.inWater && !onBridgePre ? WATER_SURFACE_Y + 0.36 : 0;
      const altErr = hoverTargetY - this.position.y;
      const desiredVy =
        altErr >= 0
          ? THREE.MathUtils.clamp(altErr * 1.6 + 2.5, 2.5, 16)
          : -THREE.MathUtils.clamp(-altErr * 0.85 + 2.5, 2.2, 32);
      this.verticalSpeed = THREE.MathUtils.damp(this.verticalSpeed, desiredVy, 3.8, delta);
      this.position.y += this.verticalSpeed * delta;

      const divePitch = THREE.MathUtils.clamp(this.verticalSpeed * 0.0055, -0.16, 0.08);
      this.pitch = THREE.MathUtils.damp(this.pitch, divePitch, 4.5, delta);

      if (wPre?.inWater && !onBridgePre && Math.abs(this.position.y - hoverTargetY) <= 0.26) {
        if (inputs.descend) {
          this.flightState = 'flight';
          this.targetFlightAltitude = Math.max(wPre.bedY + 0.62, WATER_SURFACE_Y - 1.8);
        } else {
          this.position.y = hoverTargetY;
          this.verticalSpeed = 0;
          this.flightState = 'road';
          this.suspensionHeave = -0.04;
        }
      } else if ((!wPre?.inWater || onBridgePre) && this.position.y <= 0.08) {
        const impactVy = this.verticalSpeed;
        this.position.y = wPre?.isBeach && !onBridgePre ? wPre.bedY : 0;
        this.verticalSpeed = 0;
        this.flightState = 'road';
        this.suspensionHeave = -0.05;
        this.heaveVel = THREE.MathUtils.clamp(impactVy * 0.14, -2.5, -0.65);
        this.pitchVel -= 0.28;
      }
    } else {
      if (wPre?.inWater && !onBridgePre) {
        const hoverY = WATER_SURFACE_Y + 0.36 + Math.sin(elapsed * 2.2) * 0.045;
        this.position.y = THREE.MathUtils.damp(this.position.y, hoverY, 7, delta);
        this.verticalSpeed = 0;
        if (inputs.descend || (inputs.pitchAxis ?? 0) < -0.45) {
          this.flightState = 'flight';
          this.targetFlightAltitude = Math.max(wPre.bedY + 0.62, WATER_SURFACE_Y - 2.2);
          this.position.y = Math.min(this.position.y, WATER_SURFACE_Y - 0.16);
        }
      } else if (wPre?.isBeach && !onBridgePre) {
        this.position.y = THREE.MathUtils.damp(this.position.y, wPre.bedY, 12, delta);
        this.verticalSpeed = 0;
      } else {
        this.position.y = THREE.MathUtils.damp(this.position.y, 0, 12, delta);
        this.verticalSpeed = 0;
      }
    }

    this.spaceFactor = THREE.MathUtils.clamp((this.position.y - 165) / 245, 0, 1);

    const sinH = Math.sin(this.heading);
    const cosH = Math.cos(this.heading);
    const fwdX = -sinH;
    const fwdZ = -cosH;
    const rightX = cosH;
    const rightZ = -sinH;
    this.position.x += (fwdX * this.forwardSpeed + rightX * this.lateralSpeed) * delta;
    this.position.z += (fwdZ * this.forwardSpeed + rightZ * this.lateralSpeed) * delta;

    // Angle-aware building collision with smooth tangential wall-sliding & suspension impact shock
    const carRadius = 4.2;
    for (let i = 0; i < nearbyBuildings.length; i++) {
      const b = nearbyBuildings[i];
      if (this.position.y > b.height + 1.5) continue;

      const dx = this.position.x - b.x;
      const dz = this.position.z - b.z;
      const ex = b.halfW + carRadius;
      const ez = b.halfD + carRadius;

      if (Math.abs(dx) < ex && Math.abs(dz) < ez) {
        const penX = ex - Math.abs(dx);
        const penZ = ez - Math.abs(dz);
        let nx = 0;
        let nz = 0;
        if (penX < penZ) {
          nx = Math.sign(dx || 1);
          this.position.x += nx * penX;
        } else {
          nz = Math.sign(dz || 1);
          this.position.z += nz * penZ;
        }

        const vx = fwdX * this.forwardSpeed + rightX * this.lateralSpeed;
        const vz = fwdZ * this.forwardSpeed + rightZ * this.lateralSpeed;
        const vDotN = vx * nx + vz * nz;
        if (vDotN < 0) {
          const impact = -vDotN;
          const restitution = impact > 14 ? 0.14 : 0.04;
          let newVx = vx - (1 + restitution) * vDotN * nx;
          let newVz = vz - (1 + restitution) * vDotN * nz;
          // Mild scrape friction proportional to normal impact angle
          const tangFriction = 1 - THREE.MathUtils.clamp(impact * 0.012, 0.02, 0.18);
          newVx *= tangFriction;
          newVz *= tangFriction;

          this.forwardSpeed = newVx * fwdX + newVz * fwdZ;
          this.lateralSpeed = newVx * rightX + newVz * rightZ;
          if (impact > 4) {
            this.heaveVel -= Math.min(1.35, impact * 0.052);
            this.pitchVel += Math.min(0.42, impact * 0.015);
          }
        }
      }
    }

    const wPost = options?.waterSampleFn
      ? options.waterSampleFn(this.position.x, this.position.z, _carWater)
      : null;
    const onBridgePost = Boolean(wPost && options?.isBridgeFn?.(this.position.x, this.position.z));
    if (wPost?.inWater && !onBridgePost) {
      if (this.flightState === 'flight' && this.position.y < WATER_SURFACE_Y - 0.1) {
        const minBedY = wPost.bedY + 0.58;
        if (this.position.y < minBedY) {
          this.position.y = minBedY;
        }
        this.isUnderwater = true;
        this.underwaterDepthM = Number(Math.max(0.1, WATER_SURFACE_Y - this.position.y).toFixed(1));
      } else if (this.position.y <= WATER_SURFACE_Y + 1.2) {
        this.isOverWater = true;
      }
    }
  }

  private updateSpacePhysics(
    delta: number,
    inputs: ControlInputs,
    elapsed: number,
    engineRunning: boolean,
  ): void {
    this.spaceFactor = 1;
    if (!engineRunning || inputs.brake) {
      this.boostTimer = 0;
    } else if (this.boostTimer > 0) {
      this.boostTimer = Math.max(0, this.boostTimer - delta);
    }
    const boostActive = engineRunning && (this.boostTimer > 0 || inputs.boost);
    const maxSpace = boostActive ? 325 : 195;
    const minSpace = -110;

    if (engineRunning && (inputs.throttle || boostActive)) {
      this.spaceSpeed += (boostActive ? 120 : 62) * delta;
    } else if (inputs.brake) {
      this.spaceSpeed -= 85 * delta;
    } else {
      // Meditative low-friction glide in deep space (lets backwards orbital undocking stay visible)
      this.spaceSpeed = THREE.MathUtils.damp(this.spaceSpeed, 0, 0.16, delta);
    }
    this.spaceSpeed = THREE.MathUtils.clamp(this.spaceSpeed, minSpace, maxSpace);
    this.forwardSpeed = this.spaceSpeed;

    const digitalSteer = (inputs.steerLeft ? 1 : 0) - (inputs.steerRight ? 1 : 0);
    const rawSteer = THREE.MathUtils.clamp(digitalSteer + inputs.steerAxis, -1, 1);
    this.steerAngle = THREE.MathUtils.damp(this.steerAngle, rawSteer, 4.2, delta);

    const yawRate = this.steerAngle * 0.85;
    this.heading += yawRate * delta;

    const pitchInput = engineRunning
      ? THREE.MathUtils.clamp(
          (inputs.climb ? 1 : 0) - (inputs.descend ? 1 : 0) + (inputs.pitchAxis ?? 0),
          -1.6,
          1.6,
        )
      : 0;
    this.spacePitch = THREE.MathUtils.clamp(this.spacePitch + pitchInput * 0.72 * delta, -1.05, 1.05);

    this.pitch = THREE.MathUtils.damp(this.pitch, this.spacePitch, 5.5, delta);
    this.roll = THREE.MathUtils.damp(this.roll, this.steerAngle * 0.36, 4.5, delta);
    this.suspensionHeave = Math.sin(elapsed * 0.6) * 0.04;

    const cosP = Math.cos(this.spacePitch);
    _spaceDir.set(
      -Math.sin(this.heading) * cosP,
      Math.sin(this.spacePitch),
      -Math.cos(this.heading) * cosP,
    );
    this.spacePos.addScaledVector(_spaceDir, this.spaceSpeed * delta);

    // Soft spherical orbital repulsion around nearby procedural planets' upper atmospheres
    const activePlanets = getActiveSpacePlanets(this.spacePos, 16);
    for (let i = 0; i < activePlanets.length; i++) {
      const p = activePlanets[i];
      _toPlanet.subVectors(this.spacePos, p.spacePos);
      const minDist = p.radius + 24;
      const distSq = _toPlanet.lengthSq();
      if (distSq < minDist * minDist && distSq > 0.001) {
        _toPlanet.normalize().multiplyScalar(minDist);
        this.spacePos.copy(p.spacePos).add(_toPlanet);
      }
    }
  }

  private updateOrbitPhysics(
    delta: number,
    inputs: ControlInputs,
    elapsed: number,
    engineRunning: boolean,
  ): void {
    this.spaceFactor = 1;
    if (!engineRunning || inputs.brake) {
      this.boostTimer = 0;
    } else if (this.boostTimer > 0) {
      this.boostTimer = Math.max(0, this.boostTimer - delta);
    }
    const boostActive = engineRunning && (this.boostTimer > 0 || inputs.boost);
    const planet = getPlanetConfig(this.activePlanetId);

    const digitalSteer = (inputs.steerLeft ? 1 : 0) - (inputs.steerRight ? 1 : 0);
    const rawSteer = THREE.MathUtils.clamp(digitalSteer + inputs.steerAxis, -1, 1);
    this.steerAngle = THREE.MathUtils.damp(this.steerAngle, rawSteer, 4.5, delta);

    const throttleBias = !engineRunning
      ? 0.028
      : boostActive
        ? 0.38
        : inputs.throttle
          ? 0.22
          : inputs.brake
            ? -0.08
            : 0.055;
    this.orbitTheta += (throttleBias - this.steerAngle * 0.36) * delta;

    const vInput = THREE.MathUtils.clamp(
      (inputs.climb ? 1 : 0) - (inputs.descend ? 1 : 0) + (inputs.pitchAxis ?? 0),
      -1.6,
      1.6,
    );
    const minElev = planet.isFlatDome ? 0.38 : 0.2;
    this.orbitElev = THREE.MathUtils.clamp(this.orbitElev + vInput * 0.45 * delta, minElev, 1.32);
    this.orbitDistFactor = THREE.MathUtils.clamp(
      this.orbitDistFactor + vInput * 0.22 * delta,
      1.68,
      2.52,
    );

    const r = planet.radius * this.orbitDistFactor;
    const cosE = Math.cos(this.orbitElev);
    const ox = Math.sin(this.orbitTheta) * cosE * r;
    const oy = Math.sin(this.orbitElev) * r;
    const oz = Math.cos(this.orbitTheta) * cosE * r;
    this.spacePos.set(planet.spacePos.x + ox, planet.spacePos.y + oy, planet.spacePos.z + oz);

    const horiz = Math.max(0.001, Math.hypot(ox, oz));
    const desiredHeading = Math.atan2(ox, oz);
    const desiredPitch = Math.atan2(-oy, horiz) + 0.12;
    let hDiff = ((desiredHeading - this.heading + Math.PI) % (Math.PI * 2)) - Math.PI;
    if (hDiff < -Math.PI) hDiff += Math.PI * 2;
    this.heading += hDiff * Math.min(1, delta * 8);
    this.pitch = THREE.MathUtils.damp(this.pitch, desiredPitch, 6, delta);
    this.roll = THREE.MathUtils.damp(this.roll, this.steerAngle * 0.18, 4.5, delta);
    this.suspensionHeave = Math.sin(elapsed * 0.7) * 0.04;

    this.spaceSpeed = Math.abs(throttleBias) * 620 + Math.abs(this.steerAngle) * 140;
    this.forwardSpeed = this.spaceSpeed;
  }

  public exportSaveState() {
    return {
      planetId: this.activePlanetId,
      flightState: this.flightState,
      vehicleId: this.vehicleId,
      position: { x: this.position.x, y: this.position.y, z: this.position.z },
      heading: this.heading,
      forwardSpeed: this.forwardSpeed,
      targetFlightAltitude: this.targetFlightAltitude,
      spacePos: { x: this.spacePos.x, y: this.spacePos.y, z: this.spacePos.z },
      spacePitch: this.spacePitch,
      spaceSpeed: this.spaceSpeed,
      orbitTheta: this.orbitTheta,
      orbitElev: this.orbitElev,
      orbitDistFactor: this.orbitDistFactor,
      selectedLandingSiteId: this.selectedLandingSiteId,
      isWalking: this.isWalking,
      walkerPos: { x: this.walkerPos.x, y: this.walkerPos.y, z: this.walkerPos.z },
      walkerHeading: this.walkerHeading,
      companionPos: { x: this.companionPos.x, y: this.companionPos.y, z: this.companionPos.z },
      companionHeading: this.companionHeading,
    };
  }

  public applySaveState(data: {
    planetId: PlanetId;
    flightState: VehicleFlightState;
    vehicleId?: VehicleTypeId;
    position: { x: number; y: number; z: number };
    heading: number;
    forwardSpeed: number;
    targetFlightAltitude: number;
    spacePos: { x: number; y: number; z: number };
    spacePitch: number;
    spaceSpeed: number;
    orbitTheta: number;
    orbitElev: number;
    orbitDistFactor: number;
    selectedLandingSiteId: string | null;
    isWalking: boolean;
    walkerPos: { x: number; y: number; z: number };
    walkerHeading: number;
    companionPos: { x: number; y: number; z: number };
    companionHeading: number;
  }): void {
    this.activePlanetId = data.planetId;
    this.flightState = data.flightState;
    this.vehicleId = 'coupe';
    this.position.set(data.position.x, data.position.y, data.position.z);
    this.heading = data.heading;
    this.forwardSpeed = data.forwardSpeed;
    this.targetFlightAltitude = data.targetFlightAltitude || 104;
    this.spacePos.set(data.spacePos.x, data.spacePos.y, data.spacePos.z);
    this.spacePitch = data.spacePitch || 0;
    this.spaceSpeed = data.spaceSpeed || 0;
    this.orbitTheta = data.orbitTheta ?? 0.55;
    this.orbitElev = data.orbitElev ?? 0.62;
    this.orbitDistFactor = data.orbitDistFactor ?? 2.0;
    this.selectedLandingSiteId = data.selectedLandingSiteId ?? null;
    this.isWalking = Boolean(data.isWalking);
    this.activeFloorY = data.walkerPos.y || 0;
    this.walkClampRect = null;
    this.walkerPos.set(data.walkerPos.x, data.walkerPos.y, data.walkerPos.z);
    this.walkerHeading = data.walkerHeading || 0;
    this.companionPos.set(data.companionPos.x, data.companionPos.y, data.companionPos.z);
    this.companionHeading = data.companionHeading || 0;
    this.pitch = 0;
    this.roll = 0;
    this.verticalSpeed = 0;
    this.lateralSpeed = 0;
    this.heaveVel = 0;
    this.pitchVel = 0;
    this.rollVel = 0;
    this.isOverWater = false;
    this.isUnderwater = false;
    this.underwaterDepthM = 0;
    this.isSwimming = false;
    this.companionIsSwimming = false;
    this.spaceFactor =
      this.flightState === 'space' || this.flightState === 'orbit'
        ? 1
        : THREE.MathUtils.clamp((this.position.y - 165) / 245, 0, 1);
  }

  private updateWalking(
    delta: number,
    inputs: ControlInputs,
    elapsed: number,
    nearbyBuildings: BuildingFootprint[],
    canWalkAt?: (x: number, z: number) => boolean,
    options?: {
      holdHands?: boolean;
      skipCarCollision?: boolean;
      clampWalkBounds?: (pos: THREE.Vector3) => void;
      waterSampleFn?: (x: number, z: number, out: WaterSample) => WaterSample;
      isBridgeFn?: (x: number, z: number) => boolean;
    },
  ): void {
    this.spaceFactor = 0;
    this.forwardSpeed = 0;
    this.lateralSpeed = 0;
    if (this.boostTimer > 0) {
      this.boostTimer = Math.max(0, this.boostTimer - delta);
    }
    const boostActive = this.boostTimer > 0 || inputs.boost;

    const digitalSteer = (inputs.steerLeft ? 1 : 0) - (inputs.steerRight ? 1 : 0);
    const turnInput = THREE.MathUtils.clamp(digitalSteer + inputs.steerAxis, -1, 1);
    this.walkerHeading += turnInput * 2.1 * delta;

    const moveInput = (inputs.throttle ? 1 : 0) - (inputs.brake ? 0.72 : 0);
    const walkSpeed = this.isSwimming
      ? boostActive
        ? 5.2
        : 3.1
      : boostActive
        ? 8.0
        : 4.4;
    const step = moveInput * walkSpeed;

    this.forwardSpeed = Math.abs(step);

    if (Math.abs(step) > 0.01) {
      const nextX = this.walkerPos.x - Math.sin(this.walkerHeading) * step * delta;
      const nextZ = this.walkerPos.z - Math.cos(this.walkerHeading) * step * delta;
      if (!canWalkAt || canWalkAt(nextX, nextZ)) {
        this.walkerPos.x = nextX;
        this.walkerPos.z = nextZ;
      }
      this.walkBob = this.isSwimming
        ? THREE.MathUtils.damp(this.walkBob, Math.sin(elapsed * 3.6) * 0.028, 8, delta)
        : THREE.MathUtils.damp(
            this.walkBob,
            Math.sin(elapsed * (boostActive ? 12.5 : 8.8)) * 0.042,
            14,
            delta,
          );
    } else {
      this.walkBob = this.isSwimming
        ? THREE.MathUtils.damp(this.walkBob, Math.sin(elapsed * 2.1) * 0.02, 6, delta)
        : THREE.MathUtils.damp(this.walkBob, 0, 10, delta);
    }

    // Collide player with buildings / furniture / parked car
    const prevWalkerY = this.walkerPos.y;
    const wasSwimming = this.isSwimming;
    const prevCompY = this.companionPos.y;
    const compWasSwimming = this.companionIsSwimming;

    this.walkerPos.y = this.activeFloorY;
    this.resolveWalkObstacles(this.walkerPos, 0.58, nearbyBuildings, Boolean(options?.skipCarCollision));

    if (inputs.jump && this.walkerPos.y <= this.activeFloorY + 0.05 && this.jumpVerticalSpeed === 0 && !this.isSwimming) {
      this.jumpVerticalSpeed = 5.2;
      this.companionJumpSpeed = 4.8;
    }
    if (this.jumpVerticalSpeed !== 0 || this.walkerPos.y > this.activeFloorY) {
      this.jumpVerticalSpeed -= 14 * delta;
      this.walkerPos.y += this.jumpVerticalSpeed * delta;
      if (this.walkerPos.y <= this.activeFloorY) {
        this.walkerPos.y = this.activeFloorY;
        this.jumpVerticalSpeed = 0;
      }
    }

    if (this.walkClampRect) {
      const r = this.walkClampRect;
      this.walkerPos.x = THREE.MathUtils.clamp(this.walkerPos.x, r.x - r.halfW, r.x + r.halfW);
      this.walkerPos.z = THREE.MathUtils.clamp(this.walkerPos.z, r.z - r.halfD, r.z + r.halfD);
    }
    options?.clampWalkBounds?.(this.walkerPos);

    if (options?.waterSampleFn) {
      const pw = options.waterSampleFn(this.walkerPos.x, this.walkerPos.z, _walkWater);
      const onBridgeW = Boolean(options.isBridgeFn?.(this.walkerPos.x, this.walkerPos.z));
      if (pw.inWater && !onBridgeW && pw.depth >= 1.08) {
        this.isSwimming = true;
        this.isOverWater = true;
        const surfY = pw.waterSurfaceY - 1.06;
        let nextY = wasSwimming ? prevWalkerY : surfY;

        // Look down (walkerPitch < -0.16) + walk forward (moveInput > 0) dives deeper;
        // Look up (walkerPitch > +0.16) + walk forward rises back to surface.
        if (Math.abs(moveInput) > 0.05 && Math.abs(this.walkerPitch) > 0.16) {
          nextY += moveInput * Math.sin(this.walkerPitch) * walkSpeed * delta;
        }
        if (inputs.descend) {
          nextY -= 3.0 * delta;
        }
        if (inputs.climb) {
          nextY += 3.0 * delta;
        }
        if (nextY >= surfY - 0.12 && Math.abs(moveInput) < 0.05 && !inputs.descend) {
          nextY = surfY + Math.sin(elapsed * 2.2) * 0.038;
        }

        const minBedY = pw.bedY + 0.32;
        nextY = THREE.MathUtils.clamp(nextY, minBedY, surfY + 0.04);
        this.walkerPos.y = nextY;

        this.isUnderwater = nextY < pw.waterSurfaceY - 1.56;
        this.underwaterDepthM = this.isUnderwater
          ? Number(Math.max(0.2, pw.waterSurfaceY - (nextY + 1.35)).toFixed(1))
          : 0;
      } else {
        this.isSwimming = false;
        this.isOverWater = Boolean(pw.inWater && !onBridgeW);
        this.isUnderwater = false;
        this.underwaterDepthM = 0;
        this.walkerPos.y =
          !onBridgeW && (pw.inWater || pw.isBeach)
            ? Math.max(this.activeFloorY, pw.bedY)
            : this.activeFloorY;
      }
    } else {
      this.isSwimming = false;
      this.isOverWater = false;
      this.isUnderwater = false;
      this.underwaterDepthM = 0;
      this.walkerPos.y = this.activeFloorY;
    }

    // Update companion walking alongside the player (closer when holding hands!)
    const wSin = Math.sin(this.walkerHeading);
    const wCos = Math.cos(this.walkerHeading);
    const sideGap = options?.holdHands ? 0.76 : 1.15;
    const fwdGap = options?.holdHands ? -0.15 : -0.65;
    const targetX = this.walkerPos.x + wCos * sideGap + wSin * fwdGap;
    const targetZ = this.walkerPos.z - wSin * sideGap + wCos * fwdGap;

    const toTargetX = targetX - this.companionPos.x;
    const toTargetZ = targetZ - this.companionPos.z;
    const distToAnchor = Math.hypot(toTargetX, toTargetZ);

    const toPlayerX = this.walkerPos.x - this.companionPos.x;
    const toPlayerZ = this.walkerPos.z - this.companionPos.z;
    const distToPlayer = Math.hypot(toPlayerX, toPlayerZ);

    const playerIsMoving = Math.abs(step) > 0.05;
    const anchorThresh = options?.holdHands ? 0.22 : playerIsMoving ? 0.35 : 1.75;
    if (distToAnchor > anchorThresh || distToPlayer > (options?.holdHands ? 1.25 : 2.3)) {
      const followSpeed = distToAnchor > 3.5 ? 6.2 : inputs.boost ? 7.6 : 4.4;
      const moveDist = Math.min(distToAnchor, followSpeed * delta);
      if (distToAnchor > 0.001) {
        this.companionPos.x += (toTargetX / distToAnchor) * moveDist;
        this.companionPos.z += (toTargetZ / distToAnchor) * moveDist;
        const desiredHeading = options?.holdHands && !playerIsMoving ? this.walkerHeading : Math.atan2(-toTargetX, -toTargetZ);
        let diff = ((desiredHeading - this.companionHeading + Math.PI) % (Math.PI * 2)) - Math.PI;
        if (diff < -Math.PI) diff += Math.PI * 2;
        this.companionHeading += diff * Math.min(1, delta * 7.5);
      }
      this.companionMoveSpeed = THREE.MathUtils.damp(this.companionMoveSpeed, followSpeed, 10, delta);
    } else {
      this.companionMoveSpeed = THREE.MathUtils.damp(this.companionMoveSpeed, 0, 10, delta);
      if (!playerIsMoving && distToPlayer > 0.2) {
        const facePlayerHeading = Math.atan2(-toPlayerX, -toPlayerZ);
        let diff = ((facePlayerHeading - this.companionHeading + Math.PI) % (Math.PI * 2)) - Math.PI;
        if (diff < -Math.PI) diff += Math.PI * 2;
        this.companionHeading += diff * Math.min(1, delta * 4.5);
      }
    }

    this.companionPos.y = this.activeFloorY;
    const compHit = this.resolveWalkObstacles(this.companionPos, 0.48, nearbyBuildings, Boolean(options?.skipCarCollision));
    if (compHit && this.companionJumpSpeed === 0 && !this.companionIsSwimming) {
      this.companionJumpSpeed = 4.8;
    }
    if (this.companionJumpSpeed !== 0 || this.companionPos.y > this.activeFloorY) {
      this.companionJumpSpeed -= 14 * delta;
      this.companionPos.y += this.companionJumpSpeed * delta;
      if (this.companionPos.y <= this.activeFloorY) {
        this.companionPos.y = this.activeFloorY;
        this.companionJumpSpeed = 0;
      }
    }

    if (this.walkClampRect) {
      const r = this.walkClampRect;
      this.companionPos.x = THREE.MathUtils.clamp(this.companionPos.x, r.x - r.halfW, r.x + r.halfW);
      this.companionPos.z = THREE.MathUtils.clamp(this.companionPos.z, r.z - r.halfD, r.z + r.halfD);
    }
    options?.clampWalkBounds?.(this.companionPos);

    if (options?.waterSampleFn) {
      const cw = options.waterSampleFn(this.companionPos.x, this.companionPos.z, _compWater);
      const onBridgeC = Boolean(options.isBridgeFn?.(this.companionPos.x, this.companionPos.z));
      if (cw.inWater && !onBridgeC && cw.depth >= 0.95) {
        this.companionIsSwimming = true;
        const compSurfY = cw.waterSurfaceY - 0.95;
        const playerIsDiving = this.isSwimming && this.walkerPos.y < cw.waterSurfaceY - 1.24;
        const targetCompY = playerIsDiving
          ? THREE.MathUtils.clamp(this.walkerPos.y + 0.08, cw.bedY + 0.35, compSurfY)
          : compSurfY + Math.sin(elapsed * 2.2 + 0.6) * 0.04;
        const baseY = compWasSwimming ? prevCompY : compSurfY;
        this.companionPos.y = THREE.MathUtils.damp(baseY, targetCompY, 5.5, delta);
      } else {
        this.companionIsSwimming = false;
        this.companionPos.y =
          !onBridgeC && (cw.inWater || cw.isBeach)
            ? Math.max(this.activeFloorY, cw.bedY)
            : this.activeFloorY;
      }
    } else {
      this.companionIsSwimming = false;
      this.companionPos.y = this.activeFloorY;
    }
  }

  private resolveWalkObstacles(
    pos: THREE.Vector3,
    pedRadius: number,
    nearbyBuildings: BuildingFootprint[],
    skipCarCollision = false,
  ): boolean {
    let collided = false;
    for (let i = 0; i < nearbyBuildings.length; i++) {
      const b = nearbyBuildings[i];
      if (this.activeFloorY > 0.5 && b.height <= this.activeFloorY + 0.8) {
        continue;
      }
      const dx = pos.x - b.x;
      const dz = pos.z - b.z;
      const ex = b.halfW + pedRadius;
      const ez = b.halfD + pedRadius;

      if (Math.abs(dx) < ex && Math.abs(dz) < ez) {
        collided = true;
        const penX = ex - Math.abs(dx);
        const penZ = ez - Math.abs(dz);
        if (penX < penZ) {
          pos.x += Math.sign(dx || 1) * penX;
        } else {
          pos.z += Math.sign(dz || 1) * penZ;
        }
      }
    }

    if (skipCarCollision || Math.abs(this.position.y - this.activeFloorY) > 2.2) return collided;

    const relX = pos.x - this.position.x;
    const relZ = pos.z - this.position.z;
    const cosH = Math.cos(this.heading);
    const sinH = Math.sin(this.heading);
    const localX = relX * cosH - relZ * sinH;
    const localZ = relX * sinH + relZ * cosH;

    const halfCarW = 1.48;
    const halfCarBack = 5.15;
    const halfCarFront = 2.75;
    if (localX > -halfCarW && localX < halfCarW && localZ > -halfCarFront && localZ < halfCarBack) {
      collided = true;
      const penLeft = localX + halfCarW;
      const penRight = halfCarW - localX;
      const penFront = localZ + halfCarFront;
      const penBack = halfCarBack - localZ;
      const minPen = Math.min(penLeft, penRight, penFront, penBack);

      let pushedX = localX;
      let pushedZ = localZ;
      if (minPen === penLeft) pushedX = -halfCarW;
      else if (minPen === penRight) pushedX = halfCarW;
      else if (minPen === penFront) pushedZ = -halfCarFront;
      else pushedZ = halfCarBack;

      pos.x = this.position.x + pushedX * cosH + pushedZ * sinH;
      pos.z = this.position.z - pushedX * sinH + pushedZ * cosH;
    }
    return collided;
  }
}
