import type {
  ChemistryMoleculeId,
  EducationalAnimationId,
  ThreeDModelId,
  VisualTemplateId,
} from '../types/visual';

export interface TemplateMetadata {
  title: string;
  subject: string;
  altText: string;
  caption: string;
  explanation: string;
  keyLabels: string[];
  conceptualNote?: string;
}

export const SVG_TEMPLATE_CATALOG: Record<VisualTemplateId, TemplateMetadata> = {
  human_heart: {
    title: 'Human Heart Anatomy & Blood Flow',
    subject: 'Biology',
    altText: 'Cross-section of the human heart showing four chambers, valves, septum, aorta, vena cava, and pulmonary vessels with oxygenated and deoxygenated blood flow.',
    caption: 'Deoxygenated blood (blue) flows to the lungs; oxygenated blood (red) is pumped to the body via the aorta.',
    explanation:
      'The human heart is a four-chambered muscular pump. Oxygen-poor blood enters the right atrium through the vena cava, passes through the tricuspid valve to the right ventricle, and travels via the pulmonary artery to the lungs. Oxygen-rich blood returns through the pulmonary veins into the left atrium, crosses the mitral (bicuspid) valve into the thick-walled left ventricle, and is ejected through the aortic valve into the aorta to supply the entire body.',
    keyLabels: [
      'Aorta',
      'Superior Vena Cava',
      'Pulmonary Artery',
      'Pulmonary Veins',
      'Right Atrium',
      'Left Atrium',
      'Tricuspid Valve',
      'Mitral Valve',
      'Right Ventricle',
      'Left Ventricle',
      'Septum',
      'Inferior Vena Cava',
    ],
    conceptualNote: 'Schematic anatomical cross-section emphasizing chamber relationships and blood flow direction.',
  },
  plant_cell: {
    title: 'Eukaryotic Plant Cell Structure',
    subject: 'Biology',
    altText: 'Labelled diagram of a plant cell showing the rigid cell wall, plasma membrane, chloroplasts, large central vacuole, nucleus, mitochondria, ER, and Golgi apparatus.',
    caption: 'Plant cells are distinguished by a rigid cellulose cell wall, chloroplasts for photosynthesis, and a large central vacuole.',
    explanation:
      'A typical plant cell is surrounded by a rigid cell wall that provides structural support and protects the semi-permeable cell membrane inside. Chloroplasts capture sunlight to produce glucose through photosynthesis, the large central vacuole maintains turgor pressure and stores water, the nucleus directs genetic activity, and mitochondria generate ATP through cellular respiration.',
    keyLabels: [
      'Cell Wall',
      'Cell Membrane',
      'Large Central Vacuole',
      'Chloroplast',
      'Nucleus',
      'Nucleolus',
      'Mitochondrion',
      'Endoplasmic Reticulum',
      'Golgi Apparatus',
      'Ribosomes',
      'Cytoplasm',
    ],
  },
  animal_cell: {
    title: 'Eukaryotic Animal Cell Structure',
    subject: 'Biology',
    altText: 'Labelled diagram of an animal cell displaying the plasma membrane, nucleus, mitochondria, endoplasmic reticulum, Golgi apparatus, lysosomes, and centrosome.',
    caption: 'Animal cells lack a rigid cell wall and chloroplasts, allowing flexible shape and specialized mobility.',
    explanation:
      'Animal cells are enclosed by a flexible phospholipid plasma membrane. Inside the cytoplasm sit membrane-bound organelles: the nucleus houses DNA, mitochondria carry out aerobic respiration, the rough ER synthesizes proteins with ribosomes, the Golgi apparatus packages and ships molecules, and lysosomes break down waste.',
    keyLabels: [
      'Cell Membrane',
      'Nucleus',
      'Nucleolus',
      'Mitochondrion',
      'Rough ER',
      'Smooth ER',
      'Golgi Apparatus',
      'Lysosome',
      'Ribosomes',
      'Centrosome',
    ],
  },
  electrical_circuit: {
    title: 'Simple DC Electrical Circuit (Ohm’s Law)',
    subject: 'Electronics & Physics',
    altText: 'Schematic of a closed direct current electrical circuit with a battery, switch, ammeter in series, resistor, lamp, and voltmeter in parallel.',
    caption: 'Current (I) flows continuously through a closed loop; Ohm’s Law relates voltage, current, and resistance: V = I · R.',
    explanation:
      'This closed DC circuit connects a voltage source (battery) in series with a switch, an ammeter (measuring current in amperes), a resistor, and a lamp load. A voltmeter is connected in parallel across the resistor to measure the voltage drop without diverting significant current. Conventional current flows from the positive (+) terminal toward the negative (−) terminal.',
    keyLabels: [
      'Battery (V)',
      'Switch',
      'Ammeter (A)',
      'Resistor (R)',
      'Lamp / Load',
      'Voltmeter (V)',
      'Conventional Current (I)',
    ],
  },
  photosynthesis: {
    title: 'Photosynthesis Inside the Chloroplast',
    subject: 'Biology',
    altText: 'Diagram of photosynthesis showing sunlight, water, and carbon dioxide entering the chloroplast, light-dependent reactions in thylakoids producing ATP, NADPH, and oxygen, and the Calvin cycle in the stroma producing glucose.',
    caption: 'Overall equation: 6CO₂ + 6H₂O + Light Energy → C₆H₁₂O₆ + 6O₂.',
    explanation:
      'Photosynthesis occurs in two linked stages inside the chloroplast. During the light-dependent reactions on thylakoid membranes, chlorophyll absorbs sunlight to split water molecules, releasing oxygen (O₂) and generating ATP and NADPH. In the stroma, the Calvin cycle uses ATP, NADPH, and carbon dioxide (CO₂) to synthesize glucose (C₆H₁₂O₆).',
    keyLabels: [
      'Sunlight Energy',
      'Water (H₂O)',
      'Thylakoids (Light Reactions)',
      'Oxygen (O₂)',
      'ATP & NADPH',
      'Carbon Dioxide (CO₂)',
      'Calvin Cycle (Stroma)',
      'Glucose (C₆H₁₂O₆)',
    ],
  },
  neural_network: {
    title: 'Feedforward Neural Network Architecture',
    subject: 'Artificial Intelligence',
    altText: 'Layered artificial neural network diagram showing an input layer, two hidden layers with weighted connections, and an output layer producing predictions.',
    caption: 'Information flows forward through weighted connections and nonlinear activations; training adjusts weights via backpropagation.',
    explanation:
      'A feedforward neural network organizes artificial neurons into layers: an input layer receives numeric features (x₁, x₂, x₃), hidden layers compute weighted sums plus bias followed by an activation function (such as ReLU or sigmoid), and the output layer produces class probabilities or regression predictions. During training, backpropagation propagates the loss gradient backward to update the weights.',
    keyLabels: [
      'Input Layer',
      'Hidden Layer 1',
      'Hidden Layer 2',
      'Output Layer',
      'Weights (w)',
      'Activation (σ / ReLU)',
      'Forward Pass',
      'Backpropagation',
    ],
  },
  water_cycle: {
    title: 'The Hydrological (Water) Cycle',
    subject: 'Environmental Science',
    altText: 'Diagram of the water cycle illustrating solar evaporation, plant transpiration, condensation into clouds, precipitation, surface runoff, and groundwater infiltration.',
    caption: 'Solar energy and gravity continuously move water among oceans, atmosphere, land, and living ecosystems.',
    explanation:
      'The Sun heats liquid water in oceans, lakes, and rivers, driving evaporation, while plants release vapor through transpiration. As warm moist air rises and cools, vapor condenses around tiny particles to form clouds. Droplets grow heavy and fall as precipitation (rain or snow), returning to water bodies via surface runoff and underground infiltration.',
    keyLabels: ['Solar Radiation', 'Evaporation', 'Transpiration', 'Condensation', 'Precipitation', 'Surface Runoff', 'Infiltration', 'Groundwater'],
  },
  human_eye: {
    title: 'Human Eye Cross-Section & Optical Path',
    subject: 'Biology & Physics',
    altText: 'Cross-section of the human eye showing cornea, pupil, iris, lens, vitreous humor, retina, fovea, and optic nerve with inverted image formation.',
    caption: 'The cornea and lens refract incoming light rays to focus a sharp, inverted image onto the retina.',
    explanation:
      'Light enters through the transparent cornea, passes through the pupil controlled by the iris, and is finely focused by the flexible crystalline lens onto the retina. Photoreceptor cells (rods and cones) convert light into electrical signals sent along the optic nerve to the brain, which interprets the image upright.',
    keyLabels: ['Cornea', 'Iris', 'Pupil', 'Lens', 'Retina', 'Fovea', 'Optic Nerve', 'Vitreous Humor'],
  },
  bohr_atom: {
    title: 'Bohr Atomic Model (Carbon Example)',
    subject: 'Physics & Chemistry',
    altText: 'Planetary Bohr model of a carbon atom with 6 protons and 6 neutrons in the nucleus, 2 electrons in the inner K-shell, and 4 valence electrons in the outer L-shell.',
    caption: 'Carbon (Z = 6): 2 electrons in the n = 1 shell and 4 valence electrons in the n = 2 shell.',
    explanation:
      'In the Bohr model, electrons occupy discrete quantized energy shells around a dense positively charged nucleus of protons and neutrons. Carbon has atomic number 6, meaning 6 protons and 6 electrons arranged as 2 in the inner K-shell (n = 1) and 4 valence electrons in the L-shell (n = 2), explaining its ability to form four covalent bonds.',
    keyLabels: ['Nucleus (6p⁺, 6n⁰)', 'K-Shell (n = 1)', 'L-Shell (n = 2)', 'Core Electrons (2)', 'Valence Electrons (4)'],
    conceptualNote: 'Classical Bohr shell schematic; modern quantum mechanics describes probabilistic orbital clouds.',
  },
  dna_helix: {
    title: 'DNA Double Helix & Base Pairing',
    subject: 'Biology',
    altText: 'Schematic of DNA double helix showing antiparallel sugar-phosphate backbones and complementary base pairs A-T and G-C.',
    caption: 'Chargaff’s rule: Adenine (A) pairs with Thymine (T) via 2 hydrogen bonds; Guanine (G) pairs with Cytosine (C) via 3.',
    explanation:
      'DNA consists of two antiparallel polynucleotide strands wound into a right-handed double helix. The outer sugar-phosphate backbones run in opposite directions (5′→3′ and 3′→5′), while interior nitrogenous bases form complementary hydrogen-bonded rungs that preserve the genetic code during replication.',
    keyLabels: ['Sugar-Phosphate Backbone', 'Adenine (A)', 'Thymine (T)', 'Guanine (G)', 'Cytosine (C)', 'Hydrogen Bonds', 'Major Groove'],
  },
  respiratory_alveoli: {
    title: 'Alveolar Gas Exchange in the Lungs',
    subject: 'Biology',
    altText: 'Diagram of an alveolus surrounded by a pulmonary capillary showing oxygen diffusing into blood and carbon dioxide diffusing out to be exhaled.',
    caption: 'Thin alveolar walls and dense capillary networks maximize passive diffusion of O₂ and CO₂.',
    explanation:
      'Air travels down the bronchiole into millions of microscopic air sacs called alveoli. Because the alveolar membrane and capillary wall are each only one cell thick, oxygen diffuses smoothly from high-concentration air into red blood cells, while waste carbon dioxide diffuses from the blood into the alveolus to be exhaled.',
    keyLabels: ['Bronchiole', 'Alveolus', 'Alveolar Wall', 'Capillary', 'O₂ Diffusion', 'CO₂ Diffusion', 'Red Blood Cells'],
  },
  neuron_synapse: {
    title: 'Neuron Structure & Signal Transmission',
    subject: 'Biology',
    altText: 'Diagram of a multipolar neuron showing dendrites, cell body with nucleus, axon wrapped in myelin sheath, nodes of Ranvier, and axon terminals.',
    caption: 'Electrical impulses travel rapidly along the myelinated axon from dendrites toward axon terminals.',
    explanation:
      'Neurons transmit information through coordinated electrical and chemical signaling. Dendrites receive incoming signals from neighboring cells and relay them to the cell body (soma). If the threshold is reached, an action potential travels down the axon, jumping between nodes of Ranvier across insulating myelin sheaths until reaching the axon terminals.',
    keyLabels: ['Dendrites', 'Cell Body (Soma)', 'Nucleus', 'Axon', 'Myelin Sheath', 'Node of Ranvier', 'Axon Terminals'],
  },
  four_stroke_engine: {
    title: 'Four-Stroke Internal Combustion Cycle',
    subject: 'Mechanical Engineering',
    altText: 'Four side-by-side schematics showing Intake, Compression, Power (Ignition), and Exhaust strokes of an internal combustion cylinder.',
    caption: 'One complete cycle takes two revolutions of the crankshaft (720°): Intake → Compression → Power → Exhaust.',
    explanation:
      'A four-stroke engine converts chemical energy into mechanical rotation in four phases. (1) Intake: piston moves down while the intake valve opens to draw in fuel-air mixture. (2) Compression: both valves close and the rising piston compresses the mixture. (3) Power: the spark plug ignites the mixture, driving the piston down. (4) Exhaust: the exhaust valve opens and the rising piston expels combustion gases.',
    keyLabels: ['Intake Valve', 'Exhaust Valve', 'Spark Plug', 'Piston', 'Cylinder', 'Connecting Rod', 'Crankshaft'],
  },
  solar_system_2d: {
    title: 'The Solar System — Inner & Outer Planets',
    subject: 'Physics & Astronomy',
    altText: 'Orbital diagram of the Solar System displaying the Sun and the eight planets from Mercury to Neptune along concentric paths.',
    caption: 'Not to scale: inner rocky planets orbit closer to the Sun; outer gas and ice giants orbit much farther out.',
    explanation:
      'Our Solar System is gravitationally bound to the Sun. The four inner terrestrial planets (Mercury, Venus, Earth, Mars) are compact and rocky. Beyond the asteroid belt lie two gas giants (Jupiter, Saturn) and two ice giants (Uranus, Neptune).',
    keyLabels: ['Sun', 'Mercury', 'Venus', 'Earth', 'Mars', 'Jupiter', 'Saturn', 'Uranus', 'Neptune'],
    conceptualNote: 'Relative sizes and orbital distances are compressed for clear educational viewing.',
  },
  tectonic_plates: {
    title: 'Tectonic Plate Boundaries & Subduction',
    subject: 'Geography & Earth Science',
    altText: 'Cross-section of Earth’s crust showing an oceanic plate subducting beneath a continental plate, forming a trench, volcanic arc, and mantle convection.',
    caption: 'Convection currents in the mantle slowly drive tectonic plates, reshaping continents, mountains, and oceans.',
    explanation:
      'Earth’s lithosphere is broken into rigid tectonic plates floating atop the semi-fluid asthenosphere. Where dense oceanic crust converges with lighter continental crust, it sinks into the mantle (subduction), creating deep ocean trenches, earthquakes, and volcanic mountain arcs.',
    keyLabels: ['Oceanic Plate', 'Continental Plate', 'Subduction Zone', 'Ocean Trench', 'Volcanic Arc', 'Mantle Convection'],
  },
};

export const CHEMISTRY_CATALOG: Record<
  ChemistryMoleculeId,
  {
    title: string;
    formula: string;
    iupacName: string;
    geometry: string;
    bondAngle: string;
    explanation: string;
    caption: string;
    keyLabels: string[];
  }
> = {
  benzene: {
    title: 'Benzene — Aromatic Ring Structure',
    formula: 'C₆H₆',
    iupacName: 'Benzene',
    geometry: 'Planar hexagonal ring (sp² hybridized)',
    bondAngle: '120°',
    caption: 'Six delocalized π-electrons form a continuous resonance ring inside the planar C₆ carbon hexagon.',
    explanation:
      'Benzene (C₆H₆) is the classic aromatic hydrocarbon. All six carbons are sp² hybridized, forming a flat regular hexagon with 120° bond angles. Each carbon contributes one p-electron to a shared delocalized π-electron cloud shown by the inner resonance circle, giving benzene exceptional chemical stability compared with isolated double bonds.',
    keyLabels: ['6 Carbon atoms (sp²)', '6 Hydrogen atoms', 'Delocalized π resonance ring', '120° bond angles'],
  },
  water: {
    title: 'Water Molecule (H₂O)',
    formula: 'H₂O',
    iupacName: 'Oxidane (Water)',
    geometry: 'Bent (2 lone pairs on O)',
    bondAngle: '104.5°',
    caption: 'Two lone pairs on oxygen push the O–H bonds into a polar bent geometry (104.5°).',
    explanation:
      'Oxygen has four electron regions around it (two bonding pairs and two lone pairs). Lone-pair repulsion compresses the H–O–H angle from the ideal tetrahedral 109.5° down to 104.5°. Combined with oxygen’s higher electronegativity, this makes water strongly polar and capable of hydrogen bonding.',
    keyLabels: ['Oxygen (δ−)', 'Hydrogen (δ+)', 'Polar covalent O–H bonds', 'Lone electron pairs', '104.5° angle'],
  },
  methane: {
    title: 'Methane Molecule (CH₄)',
    formula: 'CH₄',
    iupacName: 'Methane',
    geometry: 'Tetrahedral (2D projection)',
    bondAngle: '109.5°',
    caption: 'Non-polar tetrahedral hydrocarbon with four equivalent C–H single bonds (109.5° in 3D).',
    explanation:
      'Carbon forms four identical single covalent bonds with hydrogen using sp³ hybrid orbitals. In three dimensions, the hydrogens sit at the corners of a regular tetrahedron at 109.5° angles, canceling out individual bond dipoles so methane is non-polar.',
    keyLabels: ['Central Carbon (sp³)', '4 Hydrogen atoms', 'Single C–H bonds', '109.5° tetrahedral angle'],
  },
  ethanol: {
    title: 'Ethanol Molecule (C₂H₅OH)',
    formula: 'C₂H₅OH',
    iupacName: 'Ethanol',
    geometry: 'Tetrahedral C centers; bent O',
    bondAngle: '109.5° / 104.5°',
    caption: 'An alcohol featuring a non-polar ethyl chain attached to a polar hydroxyl (−OH) group.',
    explanation:
      'Ethanol contains two carbons bonded in a chain, terminated by a hydroxyl (−OH) functional group. The −OH group forms hydrogen bonds with water, making ethanol miscible with water while its hydrocarbon tail interacts with non-polar substances.',
    keyLabels: ['Methyl group (−CH₃)', 'Methylene (−CH₂−)', 'Hydroxyl group (−OH)'],
  },
  carbon_dioxide: {
    title: 'Carbon Dioxide (CO₂)',
    formula: 'CO₂',
    iupacName: 'Carbon dioxide',
    geometry: 'Linear (sp hybridized)',
    bondAngle: '180°',
    caption: 'Two polar C=O double bonds oppose each other symmetrically, making CO₂ non-polar overall.',
    explanation:
      'Carbon forms two double bonds with oxygen atoms on opposite sides (O=C=O). Because the two electron domains repel maximally at 180°, the molecule is strictly linear and its opposing bond dipoles cancel out.',
    keyLabels: ['Central Carbon', 'Two Oxygen atoms', 'C=O Double Bonds', '180° Linear Angle'],
  },
  ammonia: {
    title: 'Ammonia Molecule (NH₃)',
    formula: 'NH₃',
    iupacName: 'Azane (Ammonia)',
    geometry: 'Trigonal pyramidal',
    bondAngle: '107°',
    caption: 'One lone pair on nitrogen compresses the three N–H bonds to ~107°.',
    explanation:
      'Nitrogen has three bonding pairs and one lone pair of electrons. The lone pair repels the bonding pairs slightly more strongly than they repel each other, producing a polar trigonal pyramidal shape with a 107° bond angle.',
    keyLabels: ['Nitrogen (δ−)', '3 Hydrogens (δ+)', 'Lone pair', '107° angle'],
  },
  glucose: {
    title: 'α-D-Glucose (Pyranose Ring)',
    formula: 'C₆H₁₂O₆',
    iupacName: 'D-Glucopyranose',
    geometry: 'Six-membered ring (Haworth projection)',
    bondAngle: '~109.5°',
    caption: 'Cyclic six-membered ring formed by five carbons and one oxygen atom — the primary cellular fuel.',
    explanation:
      'In aqueous solution, glucose predominantly adopts a six-membered pyranose ring (five carbons and one oxygen). Multiple hydroxyl (−OH) groups make glucose highly soluble in water and easy to oxidize during cellular respiration to release ATP.',
    keyLabels: ['Ring Oxygen', 'Carbons C1–C6', 'Hydroxyl groups (−OH)', 'CH₂OH side chain'],
  },
  sulfuric_acid: {
    title: 'Sulfuric Acid (H₂SO₄)',
    formula: 'H₂SO₄',
    iupacName: 'Sulfuric acid',
    geometry: 'Tetrahedral around sulfur',
    bondAngle: '~109.5°',
    caption: 'Strong diprotic acid with a central sulfur bonded to two =O and two −OH groups.',
    explanation:
      'Sulfuric acid features a central sulfur atom bonded to two oxo (=O) oxygen atoms and two hydroxyl (−OH) groups. It donates two protons (H⁺) readily in water, making it one of the most widely used strong acids in chemistry and industry.',
    keyLabels: ['Central Sulfur', 'Two S=O double bonds', 'Two −OH acidic groups'],
  },
  caffeine: {
    title: 'Caffeine (Purine Alkaloid)',
    formula: 'C₈H₁₀N₄O₂',
    iupacName: '1,3,7-Trimethylxanthine',
    geometry: 'Planar fused bicyclic rings',
    bondAngle: '~120°',
    caption: 'A fused 6- and 5-membered nitrogenous ring system with three methyl groups and two carbonyls.',
    explanation:
      'Caffeine belongs to the methylxanthine class of compounds. Its fused bicyclic core closely resembles adenosine, enabling caffeine to act as a competitive antagonist at adenosine receptors in the brain, promoting alertness.',
    keyLabels: ['6-membered ring', '5-membered imidazole ring', '4 Nitrogen atoms', '2 Carbonyl oxygens', '3 Methyl groups'],
  },
};

export const ANIMATION_CATALOG: Record<EducationalAnimationId, TemplateMetadata> = {
  heart_circulation: {
    title: 'Animated Cardiac Circulation Cycle',
    subject: 'Biology',
    altText: 'Live animated heart showing alternating systole and diastole contractions with moving blue deoxygenated and red oxygenated blood particles.',
    caption: 'Use Play/Pause and Speed to observe blood moving synchronously through both cardiac circuits.',
    explanation:
      'During diastole (relaxation), the chambers fill with blood. During systole (contraction), the right ventricle sends oxygen-poor blood (blue) to the lungs while the left ventricle pumps oxygen-rich blood (red) out through the aorta to the body.',
    keyLabels: ['Right Atrium', 'Right Ventricle', 'Lungs', 'Left Atrium', 'Left Ventricle', 'Body (Aorta)'],
    conceptualNote: 'Simplified educational simulation showing synchronized blood flow and chamber contraction.',
  },
  planetary_motion: {
    title: 'Kepler’s Elliptical Planetary Motion',
    subject: 'Physics & Astronomy',
    altText: 'Interactive orbital simulation demonstrating Kepler’s laws with an elliptical orbit, Sun at one focus, and varying orbital speed.',
    caption: 'Planets sweep equal areas in equal times — moving fastest at perihelion (closest to the Sun).',
    explanation:
      'By Kepler’s First Law, planets travel along elliptical paths with the Sun at one focus. By Kepler’s Second Law (conservation of angular momentum), a planet speeds up as it approaches the Sun (perihelion) and slows down when farthest away (aphelion).',
    keyLabels: ['Sun (Focus)', 'Perihelion (Fastest)', 'Aphelion (Slowest)', 'Radius Vector', 'Elliptical Orbit'],
  },
  wave_propagation: {
    title: 'Interactive Transverse Wave Simulation',
    subject: 'Physics',
    altText: 'Live animated sine wave illustrating wave propagation, amplitude, frequency, crest, trough, and wavelength.',
    caption: 'Adjust amplitude and frequency sliders to inspect wave equation y(x,t) = A sin(kx − ωt).',
    explanation:
      'In a transverse wave, individual medium particles oscillate perpendicular (up and down) to the direction of energy travel. Increasing frequency shortens wavelength (λ = v/f) while amplitude controls peak displacement and carried energy.',
    keyLabels: ['Amplitude (A)', 'Wavelength (λ)', 'Crest', 'Trough', 'Direction of Travel'],
  },
  sorting_algorithms: {
    title: 'Sorting Algorithm Step Visualizer',
    subject: 'Computer Science',
    altText: 'Animated bar chart stepping through comparisons and swaps in Bubble, Selection, and Insertion Sort.',
    caption: 'Watch comparisons (amber) and swaps (violet) turn into a sorted sequence (emerald).',
    explanation:
      'Switch between Bubble Sort (repeated adjacent swaps), Selection Sort (placing the smallest remaining item each pass), and Insertion Sort (inserting each element into the sorted prefix) to compare their operation counts on the same array.',
    keyLabels: ['Comparing', 'Swapping', 'Sorted Portion', 'Comparison Count', 'Swap Count'],
  },
  neural_forward: {
    title: 'Neural Network Forward Propagation',
    subject: 'Artificial Intelligence',
    altText: 'Animated signal pulses traveling forward from input neurons through weighted hidden layers to output activations.',
    caption: 'Bright pulses represent weighted signals propagating forward to compute output activations.',
    explanation:
      'During inference, each input feature multiplies its outgoing edge weights and sums into hidden-layer neurons. Applying an activation function compresses each sum into an output signal that continues forward layer by layer until reaching the final prediction.',
    keyLabels: ['Input Layer', 'Hidden Layer', 'Weighted Pulses', 'Output Activations'],
  },
  molecular_motion: {
    title: 'Kinetic Theory — Molecular Motion Simulation',
    subject: 'Chemistry & Physics',
    altText: 'Interactive box of moving gas particles colliding elastically with each other and container walls as temperature changes.',
    caption: 'Raising temperature increases average kinetic energy, particle speed, and wall collision rate (pressure).',
    explanation:
      'According to kinetic molecular theory, gas molecules are in constant random motion. Temperature measures their average kinetic energy (KE = ½mv² = ³⁄₂kT). Heating the gas speeds up particles, causing more frequent, harder collisions with the walls—raising pressure.',
    keyLabels: ['Gas Particles', 'Elastic Collisions', 'Temperature (K)', 'Wall Pressure'],
  },
  four_stroke_engine: {
    title: 'Animated Four-Stroke Engine Cycle',
    subject: 'Mechanical Engineering',
    altText: 'Live animated single-cylinder internal combustion engine cycling smoothly through Intake, Compression, Power, and Exhaust strokes.',
    caption: 'Watch the valves, piston, connecting rod, crankshaft, and spark ignition synchronize over 720°.',
    explanation:
      'Every two full turns of the crankshaft produce one Power stroke: Intake pulls in air-fuel mixture (blue), Compression squeezes it (amber), the spark plug fires for the Power stroke (orange-red), and Exhaust pushes gases out (slate).',
    keyLabels: ['Intake', 'Compression', 'Power (Ignition)', 'Exhaust', 'Spark Plug', 'Crankshaft'],
  },
};

export const THREE_D_CATALOG: Record<ThreeDModelId, TemplateMetadata> = {
  solar_system: {
    title: 'Interactive 3D Solar System',
    subject: 'Physics & Astronomy',
    altText: 'Interactive 3D model of the Sun and orbiting planets that can be dragged to rotate and zoomed.',
    caption: 'Drag to orbit in 3D, scroll to zoom. Relative sizes and distances are compressed for readability.',
    explanation:
      'Explore the three-dimensional orbital plane of the Solar System. Mercury, Venus, Earth, Mars, Jupiter, Saturn (with its ring system), and outer planets revolve around the luminous central Sun.',
    keyLabels: ['Sun', 'Inner Rocky Planets', 'Gas & Ice Giants', 'Saturn’s Rings'],
    conceptualNote: 'Educational 3D model with compressed orbital distances and radii.',
  },
  atom_bohr: {
    title: 'Interactive 3D Atomic Model',
    subject: 'Physics & Chemistry',
    altText: 'Interactive 3D atom showing a proton-neutron nucleus surrounded by orbiting electrons in tilted energy shells.',
    caption: 'Drag to rotate the 3D atomic shells around the dense proton-neutron nucleus.',
    explanation:
      'This interactive 3D representation visualizes a nucleus of protons (crimson) and neutrons (slate) surrounded by electrons (cyan) traveling along distinct energy shells.',
    keyLabels: ['Protons', 'Neutrons', 'Inner Shell', 'Outer Shell', 'Electrons'],
    conceptualNote: 'Conceptual Bohr-style 3D model illustrating electron shells.',
  },
  dna_helix: {
    title: 'Interactive 3D DNA Double Helix',
    subject: 'Biology',
    altText: 'Interactive 3D double helix model with twin sugar-phosphate backbones and color-coded complementary base-pair rungs.',
    caption: 'Drag to rotate along the double helix axis and inspect antiparallel strands and base pairs.',
    explanation:
      'Two spiraled sugar-phosphate backbones twist around a central axis while complementary base pairs (A–T in cyan/amber, G–C in emerald/rose) connect the interior strands like rungs on a twisted ladder.',
    keyLabels: ['Sugar-Phosphate Strands', 'A–T Base Pairs', 'G–C Base Pairs', 'Double Helix Axis'],
  },
  molecule_ch4: {
    title: 'Interactive 3D Methane (CH₄) — Tetrahedral',
    subject: 'Chemistry',
    altText: 'Interactive 3D ball-and-stick model of methane showing true 109.5-degree tetrahedral geometry.',
    caption: 'Drag to verify why all four H–C–H bond angles equal 109.5° in 3D space.',
    explanation:
      'Unlike a flat 2D square, methane adopts a true three-dimensional tetrahedron around its central carbon atom (dark grey) so the four hydrogen atoms (white) maximize distance from one another at 109.5° angles.',
    keyLabels: ['Carbon (sp³)', '4 Hydrogens', '109.5° Tetrahedral Angle'],
  },
  molecule_h2o: {
    title: 'Interactive 3D Water (H₂O) — Bent',
    subject: 'Chemistry',
    altText: 'Interactive 3D ball-and-stick model of water showing oxygen bonded to two hydrogens at a 104.5-degree bent angle.',
    caption: 'Drag to inspect the 104.5° polar bent geometry of water.',
    explanation:
      'Water’s central oxygen atom (red) carries two lone pairs that push its two hydrogen atoms (white) into a bent 104.5° angle, producing the dipole moment responsible for hydrogen bonding and water’s unique properties.',
    keyLabels: ['Oxygen (δ−)', '2 Hydrogens (δ+)', '104.5° Bent Angle'],
  },
  molecule_benzene: {
    title: 'Interactive 3D Benzene (C₆H₆) — Planar Ring',
    subject: 'Chemistry',
    altText: 'Interactive 3D ball-and-stick model of benzene demonstrating its flat hexagonal carbon ring and delocalized ring.',
    caption: 'Drag edge-on to confirm that all 12 atoms of benzene lie strictly in a single flat plane.',
    explanation:
      'Every carbon atom in benzene is sp² hybridized, locking all six carbons and six hydrogens into a flat, symmetrical hexagon with 120° angles and a shared delocalized π-electron cloud.',
    keyLabels: ['6 Carbons (Planar Ring)', '6 Hydrogens', 'Delocalized π Cloud', '120° Angles'],
  },
};
