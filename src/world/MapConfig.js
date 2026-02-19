/**
 * MapConfig - Configuration for all static objects on the map
 * Each object has: model, position [x, y, z], rotation (Y-axis in radians), scale
 */

// Helper to convert degrees to radians
const deg = (degrees) => (degrees * Math.PI) / 180;

// Optional mission location lists (you can add more positions here; XY are world coordinates)
export const pickupLocations = [
    [-20, 0, -38],
    [-5, 0, 10],
    [20, 0, 40],
    [80, 0, -60]
];

export const dropLocations = [
    [40, 0, 30],
    [80, 0, -60],
    [-30, 0, 80],
    [-40, 0, 100]
];

// Main map objects configuration
export const mapObjects = [
    // === ROAD GRID SYSTEM ===
    // Grid spacing: 72 units between road centers
    // Coverage: -144 to +144 on both axes (4x4 blocks)
    
    // VERTICAL ROADS (running North-South, rotation: 0)
    // Column at x = -144
    ...generateVerticalRoad(-144),
    // Column at x = -72
    ...generateVerticalRoad(-72),
    // Column at x = 0
    ...generateVerticalRoad(0),
    // Column at x = 72
    ...generateVerticalRoad(72),
    // Column at x = 144
    ...generateVerticalRoad(144),

    // HORIZONTAL ROADS (running East-West, rotation: 1.572)
    // Row at z = -144
    ...generateHorizontalRoad(-144),
    // Row at z = -72
    ...generateHorizontalRoad(-72),
    // Row at z = 0
    ...generateHorizontalRoad(0),
    // Row at z = 72
    ...generateHorizontalRoad(72),
    // Row at z = 144
    ...generateHorizontalRoad(144),

    // INTERSECTIONS (4-way crossings at every grid intersection)
    ...generateIntersections(),

    // === STREET LAMPS (procedurally generated along roads) ===
    ...generateStreetLamps(),





    { 
        model: 'Car_Old_Truck.glb', 
        position: [7, 0, 10], 
        scale: 5,
        rotation: deg(-90),
        colliderScale: 0.9
    },
    { 
        model: 'Tractor_Car.glb', 
        position: [80, 0, -30], 
        scale: 0.3,
        rotation: deg(0), 
        colliderScale: 0.6
    },
    { 
        model: 'Schoolbus.glb', 
        position: [180, 0, -30], 
        scale: 1,
        rotation: deg(0), 
        colliderScale: 0.6
    },


    // === FENCES - Left side blocks ===
    { 
        model: 'Fence_Piece.glb', 
        position: [-4.75, 0, -25.25], 
        scale: 5,
        colliderScale: 0.9
    },
    { 
        model: 'Fence_Piece.glb', 
        position: [-10.25, 0, -25.25], 
        scale: 5,
        colliderScale: 0.9
    },
    { 
        model: 'Fence_Piece.glb', 
        position: [-15.75, 0, -25.25], 
        scale: 5,
        colliderScale: 0.9
    },
    { 
        model: 'Fence_Piece.glb', 
        position: [-21.25, 0, -25.25], 
        scale: 5,
        colliderScale: 0.9
    },
    { 
        model: 'Fence_Piece.glb', 
        position: [-26.25, 0, -25.25], 
        scale: 5,
        colliderScale: 0.9
    },
    { 
        model: 'Fence_Piece.glb', 
        position: [-31.75, 0, -25.25], 
        scale: 5,
        colliderScale: 0.9
    },
    { 
        model: 'Fence_Piece.glb', 
        position: [-37.25, 0, -25.25], 
        scale: 5,
        colliderScale: 0.9
    },
    { 
        model: 'Fence_Piece.glb', 
        position: [-42.75, 0, -25.25], 
        scale: 5,
        colliderScale: 0.9
    },


    { 
        model: 'Fence_Piece.glb', 
        position: [-45.5, 0, -28], 
        scale: 5,
        rotation: deg(-90),
        colliderScale: 0.9
    },
    { 
        model: 'Fence_Piece.glb', 
        position: [-45.5, 0, -33.5], 
        scale: 5,
        rotation: deg(-90),
        colliderScale: 0.9
    },
    { 
        model: 'Fence_Piece.glb', 
        position: [-45.5, 0, -39], 
        scale: 5,
        rotation: deg(-90),
        colliderScale: 0.9
    },

        { 
        model: 'Fence_Piece.glb', 
        position: [-45.5, 0, -67.75],
        rotation: deg(90),
        scale: 5,
        colliderScale: 0.9
    },
    { 
        model: 'Fence_Piece.glb', 
        position: [-45.5, 0, -62.25],
        rotation: deg(90),
        scale: 5,
        colliderScale: 0.9
    },
    { 
        model: 'Fence_Piece.glb', 
        position: [-45.5, 0, -56.75],
        rotation: deg(90),
        scale: 5,
        colliderScale: 0.9
    },


    { 
        model: 'Fence_End.glb', 
        position: [-2, 0, -28], 
        rotation: deg(90), 
        scale: 5,
        colliderScale: 0.9
    },
    { 
        model: 'Fence_Piece.glb', 
        position: [-2, 0, -33.5], 
        rotation: deg(-90), 
        scale: 5,
        colliderScale: 0.9
    },
    { 
        model: 'Fence_Piece.glb', 
        position: [-2, 0, -39], 
        rotation: deg(-90), 
        scale: 5,
        colliderScale: 0.9
    },

    { 
        model: 'Fence_Piece.glb', 
        position: [-2, 0, -57], 
        rotation: deg(90), 
        scale: 5,
        colliderScale: 0.9
    },
    { 
        model: 'Fence_Piece.glb', 
        position: [-2, 0, -62.5], 
        rotation: deg(90), 
        scale: 5,
        colliderScale: 0.9
    },
    { 
        model: 'Fence_End.glb', 
        position: [-2, 0, -68], 
        rotation: deg(90), 
        scale: 5,
        colliderScale: 0.9
    },



    { 
        model: 'Fence_Piece.glb', 
        position: [-4.75, 0, -70.5], 
        scale: 5,
        colliderScale: 0.9
    },
    { 
        model: 'Fence_Piece.glb', 
        position: [-10.25, 0, -70.5], 
        scale: 5,
        colliderScale: 0.9
    },
    { 
        model: 'Fence_Piece.glb', 
        position: [-15.75, 0, -70.5], 
        scale: 5,
        colliderScale: 0.9
    },
    { 
        model: 'Fence_Piece.glb', 
        position: [-21.25, 0, -70.5], 
        scale: 5,
        colliderScale: 0.9
    },
    { 
        model: 'Fence_Piece.glb', 
        position: [-26.25, 0, -70.5], 
        scale: 5,
        colliderScale: 0.9
    },
    { 
        model: 'Fence_Piece.glb', 
        position: [-31.75, 0, -70.5], 
        scale: 5,
        colliderScale: 0.9
    },
    { 
        model: 'Fence_Piece.glb', 
        position: [-37.25, 0, -70.5], 
        scale: 5,
        colliderScale: 0.9
    },
    { 
        model: 'Fence_Piece.glb', 
        position: [-42.75, 0, -70.5], 
        scale: 5,
        colliderScale: 0.9
    },




    // === BUILDINGS - Left side blocks ===
    { 
        model: 'House.glb', 
        position: [-10, 0, -38], 
        rotation: deg(180), 
        scale: 12.5,
        colliderScale: 0.7
    },
    { 
        model: 'House.glb', 
        position: [-40, 0, -38], 
        rotation: deg(180), 
        scale: 12.5,
        colliderScale: 0.7
    },
    { 
        model: 'Business_Building.glb', 
        position: [-35, 0, -64], 
        scale: 12.5,
        colliderScale: 0.7
    },

    // === BUILDINGS - The Sawmill ===
    { 
        model: 'Sawmill_Saw.glb', 
        position: [-85, 0, -114], 
        scale: 3.5,
        colliderScale: 0.8
    },
    { 
        model: 'Sawmill_Saw.glb', 
        position: [-105, 0, -114], 
        scale: 3.5,
        colliderScale: 0.8
    },

    { 
        model: 'Wood_Pile.glb', 
        position: [-75, 0, -138], 
        scale: 7,
        colliderScale: 0.8
    },
    { 
        model: 'Wood_Pile.glb', 
        position: [-75, 0, -130], 
        scale: 7,
        colliderScale: 0.8
    },
    { 
        model: 'Wood_Pile.glb', 
        position: [-75, 0, -122], 
        scale: 7,
        colliderScale: 0.8
    },
    { 
        model: 'Wood_Pile.glb', 
        position: [-75, 0, -114], 
        scale: 7,
        colliderScale: 0.8
    },


    { 
        model: 'Wood_Pile.glb', 
        position: [-115, 0, -138], 
        scale: 7,
        colliderScale: 0.8
    },
    { 
        model: 'Wood_Pile.glb', 
        position: [-115, 0, -130], 
        scale: 7,
        colliderScale: 0.8
    },
    { 
        model: 'Wood_Pile.glb', 
        position: [-115, 0, -122], 
        scale: 7,
        colliderScale: 0.8
    },
    { 
        model: 'Wood_Pile.glb', 
        position: [-115, 0, -114], 
        scale: 7,
        colliderScale: 0.8
    },

    { 
        model: 'Cabin.glb', 
        position: [-95, 0, -130], 
        scale: 27,
        colliderScale: 0.8
    },

    // === BUILDINGS - The Family Neighbourhood ===
    { 
        model: 'Family_House.glb', 
        position: [-8, 0, -135], 
        scale: 10,
        colliderScale: 0.8
    },
    { 
        model: 'Family_House.glb', 
        position: [-22, 0, -135], 
        scale: 10,
        colliderScale: 0.8
    },
    { 
        model: 'Family_House.glb', 
        position: [-36, 0, -135], 
        scale: 10,
        colliderScale: 0.8
    },

    { 
        model: 'Family_House.glb', 
        position: [-8, 0, -105], 
        scale: 10,
        rotation: deg(180),
        colliderScale: 0.8
    },
    { 
        model: 'Family_House.glb', 
        position: [-22, 0, -105], 
        scale: 10,
        rotation: deg(180),
        colliderScale: 0.8
    },
    { 
        model: 'Family_House.glb', 
        position: [-36, 0, -105], 
        scale: 10,
        rotation: deg(180),
        colliderScale: 0.8
    },

    // === BUILDINGS - The Structures ===

    { 
        model: 'Structure.glb', 
        position: [34, 0, -100], 
        scale: 1.5,
        rotation: deg(0),
        colliderScale: 0.8
    },
    { 
        model: 'Structure_1.glb', 
        position: [54, 0, -100], 
        scale: 1.5,
        rotation: deg(0),
        colliderScale: 0.8
    },
    { 
        model: 'Structure_2.glb', 
        position: [44, 0, -140], 
        scale: 1.5,
        rotation: deg(0),
        colliderScale: 0.8
    },
    { 
        model: 'Structure_3.glb', 
        position: [32, 0, -140], 
        scale: 1.5,
        rotation: deg(0),
        colliderScale: 0.8
    },

    { 
        model: 'Container.glb', 
        position: [44, 0, -110], 
        scale: 0.8,
        rotation: deg(0),
        colliderScale: 0.8
    },
    { 
        model: 'Container.glb', 
        position: [30, 0, -110], 
        scale: 0.8,
        rotation: deg(0),
        colliderScale: 0.8
    },
    { 
        model: 'Container.glb', 
        position: [44, 0, -114], 
        scale: 0.8,
        rotation: deg(0),
        colliderScale: 0.8
    },
    { 
        model: 'Container.glb', 
        position: [30, 0, -114], 
        scale: 0.8,
        rotation: deg(0),
        colliderScale: 0.8
    },

    { 
        model: 'Container_Small.glb', 
        position: [70, 0, -105], 
        scale: 1.75,
        rotation: deg(0),
        colliderScale: 1
    },
    { 
        model: 'Container_Small.glb', 
        position: [70, 0, -100], 
        scale: 1.75,
        rotation: deg(0),
        colliderScale: 1
    },
    { 
        model: 'Barrel.glb', 
        position: [64, 0, -97],
        scale: 1.75,
        rotation: deg(0),
        colliderScale: 1
    },
    { 
        model: 'Barrel.glb', 
        position: [63, 0, -100], 
        scale: 1.5,
        colliderScale: 1
    },
    { 
        model: 'Barrel.glb', 
        position: [65, 0, -100], 
        scale: 1.5,
        colliderScale: 1
    },

    { 
        model: 'Shipping_Container.glb', 
        position: [68, 0, -125], 
        scale: 1.75,
        rotation: deg(0),
        colliderScale: 1
    },
    { 
        model: 'Shipping_Container.glb', 
        position: [68, 0, -135], 
        scale: 1.75,
        rotation: deg(0),
        colliderScale: 1
    },
    { 
        model: 'Shipping_Container.glb', 
        position: [68, 0, -140], 
        scale: 1.5,
        rotation: deg(0),
        colliderScale: 1
    },


    { 
        model: 'Basketball_court.glb', 
        position: [118, 0, -133], 
        scale: 1.25,
        rotation: deg(90),
        colliderScale: 1
    },
    { 
        model: 'Tennis_court.glb', 
        position: [118, 0, -110], 
        scale: 1.5,
        rotation: deg(0),
        colliderScale: 1
    },


    // === BUILDINGS - The Farm ===
    { 
        model: 'Barn.glb', 
        position: [-85, 0, -64], 
        scale: 2,
        colliderScale: 0.8
    },

    { 
        model: 'Pumpkin.glb', 
        position: [-77, 0, -70], 
        scale: 1,
        noCollision: true
    },
    { 
        model: 'Pumpkin.glb', 
        position: [-77, 0, -68], 
        scale: 1,
        noCollision: true
    },
    { 
        model: 'Pumpkin.glb', 
        position: [-77, 0, -66], 
        scale: 1,
        noCollision: true
    },
    { 
        model: 'Pumpkin.glb', 
        position: [-77, 0, -64], 
        scale: 1,
        noCollision: true
    },
    { 
        model: 'Pumpkin.glb', 
        position: [-77, 0, -62], 
        scale: 1,
        noCollision: true
    },
    { 
        model: 'Pumpkin.glb', 
        position: [-77, 0, -60], 
        scale: 1,
        noCollision: true
    },
    { 
        model: 'Pumpkin.glb', 
        position: [-77, 0, -58], 
        scale: 1,
        noCollision: true
    },

    { 
        model: 'Pumpkin.glb', 
        position: [-75, 0, -70], 
        scale: 1,
        noCollision: true
    },
    { 
        model: 'Pumpkin.glb', 
        position: [-75, 0, -68], 
        scale: 1,
        noCollision: true
    },
    { 
        model: 'Pumpkin.glb', 
        position: [-75, 0, -66], 
        scale: 1,
        noCollision: true
    },
    { 
        model: 'Pumpkin.glb', 
        position: [-75, 0, -64], 
        scale: 1,
        noCollision: true
    },
    { 
        model: 'Pumpkin.glb', 
        position: [-75, 0, -62], 
        scale: 1,
        noCollision: true
    },
    { 
        model: 'Pumpkin.glb', 
        position: [-75, 0, -60], 
        scale: 1,
        noCollision: true
    },
    { 
        model: 'Pumpkin.glb', 
        position: [-75, 0, -58], 
        scale: 1,
        noCollision: true
    },


    { 
        model: 'Field.glb', 
        position: [-100, 0, -64], 
        scale: 6,
        rotation: deg(90), 
        noCollision: true
    },
    { 
        model: 'Field.glb', 
        position: [-112, 0, -64], 
        scale: 6,
        rotation: deg(90),
        noCollision: true
    },
    { 
        model: 'Field.glb', 
        position: [-100, 0, -52], 
        scale: 6,
        rotation: deg(90), 
        noCollision: true
    },
    { 
        model: 'Field.glb', 
        position: [-112, 0, -52], 
        scale: 6,
        rotation: deg(90),
        noCollision: true
    },

    { 
        model: 'Silo.glb', 
        position: [-78, 0, -30], 
        scale: 2,
        rotation: deg(180), 
        colliderScale: 0.8
    },
    { 
        model: 'Tractor_Car.glb', 
        position: [-86, 0, -30], 
        scale: 0.3,
        rotation: deg(135), 
        colliderScale: 0.6
    },

    // === BUILDINGS - Market stalls ===
    { 
        model: 'Market_Stalls_Compact.glb', 
        position: [-111, 0, 10], 
        scale: 7,
        colliderScale: 0.9
    },
    { 
        model: 'Car_Old_Truck.glb', 
        position: [-111, 0, 20], 
        scale: 5,
        colliderScale: 0.9
    },
    { 
        model: 'Market_Stalls_Compact.glb', 
        position: [-111, 0, 30], 
        scale: 7,
        colliderScale: 0.9
    },
    { 
        model: 'Business_Building.glb', 
        position: [-80, 0, 37], 
        scale: 8.5,
        rotation: deg(180),
        colliderScale: 0.9
    },

    { 
        model: 'Bar_Table.glb', 
        position: [-90, 0, 5], 
        scale: 2,
        rotation: deg(45),
        colliderScale: 0.9
    },
    { 
        model: 'Bar_Table.glb', 
        position: [-97, 0, 5], 
        scale: 2,
        rotation: deg(-45),
        colliderScale: 0.9
    },
    { 
        model: 'Bar_Table.glb', 
        position: [-90, 0, 13], 
        scale: 2,
        rotation: deg(-45),
        colliderScale: 0.9
    },
    { 
        model: 'Bar_Table.glb', 
        position: [-97, 0, 13], 
        scale: 2,
        rotation: deg(45),
        colliderScale: 0.9
    },



    { 
        model: 'Small_Building.glb',
        position: [32, 0, 40],
        rotation: deg(180), 
        scale: 12.5
    },


    { 
        model: 'Building.glb', 
        position: [30, 0, -30.5], 
        rotation: deg(180), 
        scale: 6.5 
    },
    { 
        model: 'Building.glb', 
        position: [30, 0, -65], 
        scale: 6.5 
    },
    {
        model: 'Building.glb', 
        position: [43, 0, -30.5], 
        rotation: deg(180), 
        scale: 6.5 
    },
    { 
        model: 'Building.glb', 
        position: [43, 0, -65], 
        scale: 6.5 
    },
    { 
        model: 'Building.glb', 
        position: [56, 0, -30.5], 
        rotation: deg(180), 
        scale: 6.5 
    },
    { 
        model: 'Building.glb', 
        position: [56, 0, -65], 
        scale: 6.5 
    },



    { 
        model: 'Building.glb', 
        position: [108, 0, -30.5], 
        rotation: deg(180), 
        scale: 6.5 
    },
    { 
        model: 'Building.glb', 
        position: [108, 0, -65], 
        scale: 6.5 
    },
    {
        model: 'Building.glb', 
        position: [121, 0, -30.5], 
        rotation: deg(180), 
        scale: 6.5 
    },
    { 
        model: 'Building.glb', 
        position: [121, 0, -65], 
        scale: 6.5 
    },
    { 
        model: 'Building.glb', 
        position: [134, 0, -30.5], 
        rotation: deg(180), 
        scale: 6.5 
    },
    { 
        model: 'Building.glb', 
        position: [134, 0, -65], 
        scale: 6.5 
    },



    // === BUILDINGS - Right side blocks ===
    { 
        model: 'Skyscraper.glb', 
        position: [105, 0, 40], 
        rotation: deg(270), 
        scale: 10 
    },
    { 
        model: 'Skyscraper.glb', 
        position: [135, 0, 40], 
        rotation: deg(270), 
        scale: 10 
    },
    { 
        model: 'Skyscraper.glb', 
        position: [105, 0, 10], 
        rotation: deg(270), 
        scale: 10 
    },
    { 
        model: 'Skyscraper.glb', 
        position: [135, 0, 10], 
        rotation: deg(270), 
        scale: 10 
    },
    { 
        model: 'Fountain.glb', 
        position: [120, 0, 25], 
        rotation: deg(270), 
        scale: 0.8
    },

    // === BUILDINGS - Town Hall ===
    { 
        model: 'Big_Brick_Building.glb', 
        position: [-12, 0, 108], 
        rotation: deg(180), 
        scale: 5,
        colliderScale: 0.9
    },
    { 
        model: 'Town_House.glb', 
        position: [-32, 0, 108], 
        rotation: deg(180), 
        scale: 5,
        colliderScale: 0.9
    },
    { 
        model: 'Town_Center_Second_Age.glb', 
        position: [-11, 0, 82],
        rotation: deg(180), 
        scale: 7,
        colliderScale: 0.9
    },


    // === BUILDINGS - The Park ===
    { 
        model: 'Gazebo.glb', 
        position: [30, 0, 114], 
        rotation: deg(0), 
        scale: 1,
        colliderScale: 0.9
    },
    { 
        model: 'Gazebo.glb', 
        position: [30, 0, 78], 
        rotation: deg(-90), 
        scale: 1,
        colliderScale: 0.9
    },
    { 
        model: 'Gazebo.glb', 
        position: [66, 0, 78], 
        rotation: deg(-180), 
        scale: 1,
        colliderScale: 0.9
    },
    { 
        model: 'Gazebo.glb', 
        position: [66, 0, 114], 
        rotation: deg(-270), 
        scale: 1,
        colliderScale: 0.9
    },

    { 
        model: 'Fountain.glb', 
        position: [48, 0, 96], 
        rotation: deg(270), 
        scale: 0.8
    },

    { model: 'Tree.glb', position: [58, 0, 114], rotation: 0, scale: 1.2 },
    { model: 'Tree.glb', position: [38, 0, 114], rotation: 0, scale: 1.2 },

    { model: 'Tree.glb', position: [58, 0, 78], rotation: 0, scale: 1.2 },
    { model: 'Tree.glb', position: [38, 0, 78], rotation: 0, scale: 1.2 },

    { model: 'Tree.glb', position: [66, 0, 88], rotation: 0, scale: 1.2 },
    { model: 'Tree.glb', position: [66, 0, 104], rotation: 0, scale: 1.2 },
    

    // === BUILDINGS - The Church ===
    { 
        model: 'Church.glb', 
        position: [-105, 0, 100], 
        rotation: deg(180), 
        scale: 1.7
    },
    { 
        model: 'Crypt.glb', 
        position: [-80, 0, 105], 
        rotation: deg(180), 
        scale: 1
    },

    { 
        model: 'Cross.glb', 
        position: [-83, 0, 75], 
        rotation: deg(-45), 
        scale: 0.5
    },

    // Replaced Gas Station
    // The previous gas station used many separate components and custom logic.
    // It has been replaced with a single prebuilt town-center style block.
    {
        model: 'Town_Center_Second_Age.glb',
        position: [125, 0, 130],
        rotation: deg(270),
        scale: 5.0,          // was 2.5 (too small)
        colliderScale: 0.9,
        snapToGrid: true,
        centerInBlock: true
    },
    // // Add a small plaza next to it to make the area feel less empty.
    {
        model: 'Fountain.glb',
        position: [110, 0, 80],
        rotation: deg(270),
        scale: 1.0,
        colliderScale: 0.95,
    },

    // // Extra buildings / props to populate the block
    {
        model: 'Business_Building.glb',
        position: [130, 0, 100],
        rotation: deg(270),
        scale: 15,
        colliderScale: 0.8,
    },
    {
        model: 'Small_Building.glb',
        position: [130, 0, 80],
        rotation: deg(90),
        scale: 15,
        colliderScale: 0.85,
    },


    // === PARKING LOT (logical) ===
    // Only define where the lot sits in the city grid.
    // The ParkingLot class will spawn ground and 2 cars.
    // Lamps are generated procedurally by generateStreetLamps().
    {
        model: 'Parking_Lot.glb', // logical identifier, real models come from ParkingLot class
        position: [-23, 0, 23],
        rotation: 0,
        scale: 14.0, // bigger overall scale than before
        isParkingLot: true
    },

    // === STREET LAMPS ===
    // Parking lot lamps (positioned where parking lot is at [-23, 0, 23])
    {
        model: 'Street_Lamp.glb',
        position: [-22, 0, 25.5],
        rotation: 3,
        scale: 11.5,
        colliderScale: 0.9
    },
    {
        model: 'Street_Lamp.glb',
        position: [-22, 0, 5],
        rotation: 3,
        scale: 11.5,
        colliderScale: 0.9
    },
    {
        model: 'Street_Lamp.glb',
        position: [-18, 0, 10],
        rotation: 0,
        scale: 11.5,
        colliderScale: 0.9
    },

    {
        model: 'Large_Building.glb',
        position: [43, 0, 13],
        rotation: 0,
        scale: 12.5,
        colliderScale: 0.9
    },

    // === TREES - Around buildings ===
    { model: 'Tree.glb', position: [-220, 0, -220], rotation: 0, scale: 1.2 },
    { model: 'Pine.glb', position: [-220, 0, -100], rotation: deg(45), scale: 1.1 },
    { model: 'Tree.glb', position: [-220, 0, 180], rotation: deg(90), scale: 1.1 },
    
    { model: 'Pine.glb', position: [220, 0, -220], rotation: deg(60), scale: 1.2 },
    { model: 'Tree.glb', position: [220, 0, -100], rotation: deg(180), scale: 1.1 },
    { model: 'Tree.glb', position: [220, 0, 180], rotation: deg(150), scale: 1.2 },


    {
        model: 'Park_Bench.glb',
        position: [35, 0, -57],
        rotation: deg(-90),
        scale: 0.7,
        colliderScale: 0.9
    },
    {
        model: 'Park_Bench.glb',
        position: [32, 0, -57],
        rotation: deg(-90),
        scale: 0.7,
        colliderScale: 0.9
    },
];

// Helper functions for road generation
function generateVerticalRoad(x) {
    const roads = [];
    const intersections = [-144, -72, 0, 72, 144];

    // Generate road segments between each pair of intersections
    for (let i = 0; i < intersections.length - 1; i++) {
        const crossingZ = intersections[i] - 12; // Intersection position (shifted by -12)
        const nextCrossingZ = intersections[i + 1] - 12;

        // Place roads from end of one intersection to start of next
        // Intersections are at crossingZ, so roads go from crossingZ + 12 to nextCrossingZ - 12
        for (let z = crossingZ + 24; z <= nextCrossingZ - 12; z += 12) {
            roads.push({
                model: 'Road.glb',
                position: [x, 0.30, z + 0.3],
                rotation: 0,
                scale: 2
            });
        }
    }
    return roads;
}

function generateHorizontalRoad(z) {
    const roads = [];
    const intersections = [-144, -72, 0, 72, 144];

    // Generate road segments between each pair of intersections
    for (let i = 0; i < intersections.length - 1; i++) {
        const crossingX = intersections[i] + 12; // Intersection position (shifted by +12)
        const nextCrossingX = intersections[i + 1] + 12;

        // Place roads from end of one intersection to start of next
        // Intersections are at crossingX, so roads go from crossingX + 24 to nextCrossingX - 12
        for (let x = crossingX + 24; x <= nextCrossingX - 11; x += 12) {
            roads.push({
                model: 'Road.glb',
                position: [x + 0.2, 0.30, z - 0.2],
                rotation: 1.572,
                scale: 2
            });
        }
    }
    return roads;
}

function generateIntersections() {
    const intersections = [];
    const positions = [-144, -72, 0, 72, 144];

    for (let x of positions) {
        for (let z of positions) {
            intersections.push({
                model: 'road4way.glb',
                position: [x + 12, 0.30, z - 12],
                rotation: 0,
                scale: 2
            });
        }
    }
    return intersections;
}

function generateStreetLamps() {
    const lamps = [];
    const roadPositions = [-144, -72, 0, 72, 144];
    const lampOffset = 0; // Distance from road center to lamp (both sides)
    const lampScale = 11.5;
    const lampColliderScale = 0.9;

    for (let x of roadPositions) {
        for (let i = 0; i < roadPositions.length - 1; i += 2) { // Skip every other segment
            const startZ = roadPositions[i];
            const endZ = roadPositions[i + 1];
            const midZ = (startZ + endZ) / 2; // Midpoint of segment

            // Left side of road only (no right side to save performance)
            lamps.push({
                model: 'Street_Lamp.glb',
                position: [x - lampOffset, 0, midZ],
                rotation: 1.5,
                scale: lampScale,
                colliderScale: lampColliderScale
            });
        }
    }
    for (let z of roadPositions) {
        for (let i = 0; i < roadPositions.length - 1; i += 2) { // Skip every other segment
            const startX = roadPositions[i];
            const endX = roadPositions[i + 1];
            const midX = (startX + endX) / 2; // Midpoint of segment

            lamps.push({
                model: 'Street_Lamp.glb',
                position: [midX, 0, z - lampOffset],
                rotation: 0,
                scale: lampScale,
                colliderScale: lampColliderScale
            });
        }
    }

    return lamps;
}

export const proceduralConfig = {
    trees: {
        models: ['Tree.glb', 'Pine.glb'],
        count: 25,
        area: { xMin: -200, xMax: 200, zMin: -200, zMax: 200 },
        scaleRange: { min: 0.8, max: 1.3 },
        borderWidth: 40,
        filter: null
    }
};

proceduralConfig.trees.filter = (x, z) => {
    const roadPositions = [-144, -72, 0, 72, 144];
    const nearVerticalRoad = roadPositions.some(roadX => Math.abs(x - roadX) < 8);
    const nearHorizontalRoad = roadPositions.some(roadZ => Math.abs(z - roadZ) < 8);
    if (nearVerticalRoad || nearHorizontalRoad) return false;

    const cityExtent = 144; // half-size of city grid
    const bw = Number(proceduralConfig.trees.borderWidth || 40);
    // Tree allowed if position is outside the inner city box by borderWidth
    const outsideX = Math.abs(x) > (cityExtent - bw);
    const outsideZ = Math.abs(z) > (cityExtent - bw);
    return outsideX || outsideZ;
};
