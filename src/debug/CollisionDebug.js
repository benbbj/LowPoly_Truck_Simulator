// Debug overlay for collision system
export function createCollisionDebug(world) {
    const div = document.createElement('div');
    div.id = 'collision-debug';
    div.style.cssText = `
        position: fixed;
        top: 200px;
        right: 20px;
        background: rgba(0,0,0,0.9);
        color: #0f0;
        padding: 15px;
        font-family: monospace;
        font-size: 14px;
        border: 2px solid #0f0;
        z-index: 9999;
        min-width: 350px;
    `;
    document.body.appendChild(div);

    setInterval(() => {
        const road = world.roadIndex;
        const ph = world.physics;
        const tr = world.truck;
        const staticCount = ph?.staticBodies?.length || 0;
        const warning = staticCount === 0 ? '<strong style="color:#f00">⚠️ NO BODIES!</strong>' : '';

        const proxyExists = !!ph?.truckProxyBody;
        const proxyStaticContacts = ph?.lastStaticContactCount ?? 0;

        const reason = ph?.lastStaticOverlapReason || 'n/a';
        const ob = ph?.lastStaticOverlapBody;
        const he = ob?.shapes?.[0]?.halfExtents;
        const offender = ob && he
            ? `pos(${ob.position.x.toFixed(1)}, ${ob.position.z.toFixed(1)}) half(${he.x.toFixed(1)},${he.z.toFixed(1)})`
            : 'n/a';

        const roadCount = road?.roadSurfaces?.length || 0;
        const roadWarning = roadCount === 0 ? '<strong style="color:#f00">⚠️ NO ROADS!</strong>' : '';

        div.innerHTML = `
<strong>🔍 COLLISION DEBUG</strong>
RoadIndex:
  Roads: ${roadCount} ${roadWarning}

Physics:
  Static bodies: ${staticCount} ${warning}
  Bodies built: ${ph?._staticsBuilt ? 'YES' : 'NO'}
  Truck attached: ${ph?._bodyAttached ? 'YES' : 'NO'}
  Proxy exists: ${proxyExists ? 'YES' : '<span style="color:#f00">NO</span>'}
  Proxy static contacts: ${proxyStaticContacts}
  Static overlap source: ${reason}
  Offender: ${offender}

Truck:
  Pos: (${tr?.position?.x?.toFixed(1) || 0}, ${tr?.position?.z?.toFixed(1) || 0})
  Speed: ${((tr?.speed || 0) * 3.6).toFixed(0)} km/h
  Crashed: ${tr?.crashed ? 'YES' : 'NO'}

<em>F12 → window.debugCollision()</em>
        `;
    }, 100);
}
