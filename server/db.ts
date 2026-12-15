import Database from 'better-sqlite3';
import fs from 'fs';
import path from 'path';

const DATA_DIR = path.resolve(process.cwd(), 'data');
const UPLOADS_DIR = path.resolve(DATA_DIR, 'uploads');
const DB_PATH = path.resolve(DATA_DIR, 'mangaltaxo.db');

if (!fs.existsSync(DATA_DIR)) {
  fs.mkdirSync(DATA_DIR, { recursive: true });
}
if (!fs.existsSync(UPLOADS_DIR)) {
  fs.mkdirSync(UPLOADS_DIR, { recursive: true });
}

export const uploadsDirectory = UPLOADS_DIR;

export const db = new Database(DB_PATH);
db.pragma('journal_mode = WAL');
db.pragma('foreign_keys = ON');

export function initializeDatabase(): void {
  db.exec(`
    CREATE TABLE IF NOT EXISTS users (
      user_id INTEGER PRIMARY KEY AUTOINCREMENT,
      full_name TEXT NOT NULL,
      email TEXT NOT NULL UNIQUE,
      password_hash TEXT NOT NULL,
      role TEXT NOT NULL CHECK (role IN ('FSSMStudent', 'FSSMLecturer', 'Admin')),
      matric_no TEXT UNIQUE,
      staff_id TEXT UNIQUE,
      department TEXT,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS student_whitelists (
      whitelist_id INTEGER PRIMARY KEY AUTOINCREMENT,
      matric_no TEXT NOT NULL,
      semester TEXT NOT NULL,
      is_registered INTEGER NOT NULL DEFAULT 0,
      registered_user_id INTEGER,
      imported_at TEXT NOT NULL DEFAULT (datetime('now')),
      UNIQUE (matric_no, semester),
      FOREIGN KEY (registered_user_id) REFERENCES users(user_id) ON DELETE SET NULL
    );

    CREATE TABLE IF NOT EXISTS semester_passcodes (
      passcode_id INTEGER PRIMARY KEY AUTOINCREMENT,
      course_code TEXT NOT NULL,
      passcode TEXT NOT NULL UNIQUE,
      semester TEXT NOT NULL,
      is_active INTEGER NOT NULL DEFAULT 1,
      created_by_admin_id INTEGER NOT NULL,
      expires_at TEXT NOT NULL,
      FOREIGN KEY (created_by_admin_id) REFERENCES users(user_id)
    );

    CREATE TABLE IF NOT EXISTS mangrove_species (
      species_id INTEGER PRIMARY KEY AUTOINCREMENT,
      scientific_name TEXT NOT NULL UNIQUE,
      family TEXT NOT NULL,
      common_name TEXT NOT NULL,
      coastal_zonation TEXT NOT NULL CHECK (coastal_zonation IN ('Seaward', 'Mid-Zone', 'Landward', 'Estuarine')),
      diagnostic_traits TEXT NOT NULL,
      root_type TEXT NOT NULL,
      leaf_shape TEXT NOT NULL,
      global_distribution TEXT,
      reference_image_path TEXT,
      is_active INTEGER NOT NULL DEFAULT 1
    );

    CREATE TABLE IF NOT EXISTS quiz_questions (
      question_id INTEGER PRIMARY KEY AUTOINCREMENT,
      species_id INTEGER,
      prompt_text TEXT NOT NULL,
      specimen_image_path TEXT,
      answer_options_json TEXT NOT NULL,
      correct_option TEXT NOT NULL CHECK (correct_option IN ('A', 'B', 'C', 'D')),
      explanation TEXT NOT NULL,
      FOREIGN KEY (species_id) REFERENCES mangrove_species(species_id) ON DELETE SET NULL
    );

    CREATE TABLE IF NOT EXISTS specimen_scans (
      scan_id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER,
      predicted_species_id INTEGER NOT NULL,
      specimen_image_path TEXT NOT NULL,
      segmented_image_path TEXT NOT NULL,
      confidence_score REAL NOT NULL,
      is_low_confidence INTEGER NOT NULL DEFAULT 0,
      is_reference_scan INTEGER NOT NULL DEFAULT 0,
      latitude REAL,
      longitude REAL,
      root_observation TEXT,
      top_candidates_json TEXT,
      ai_notes TEXT,
      scanned_at TEXT NOT NULL DEFAULT (datetime('now')),
      FOREIGN KEY (user_id) REFERENCES users(user_id) ON DELETE SET NULL,
      FOREIGN KEY (predicted_species_id) REFERENCES mangrove_species(species_id)
    );

    CREATE TABLE IF NOT EXISTS phenomic_metrics (
      metric_id INTEGER PRIMARY KEY AUTOINCREMENT,
      scan_id INTEGER NOT NULL UNIQUE,
      blade_length_cm REAL NOT NULL,
      blade_width_cm REAL NOT NULL,
      aspect_ratio REAL NOT NULL,
      hsv_color_profile TEXT NOT NULL,
      glcm_vein_texture TEXT NOT NULL,
      FOREIGN KEY (scan_id) REFERENCES specimen_scans(scan_id)
    );

    CREATE TABLE IF NOT EXISTS field_reports (
      report_id INTEGER PRIMARY KEY AUTOINCREMENT,
      student_user_id INTEGER NOT NULL,
      lecturer_user_id INTEGER,
      course_code TEXT NOT NULL,
      study_site_name TEXT NOT NULL,
      shannon_index_h REAL,
      simpson_index_d REAL,
      pielou_evenness_j REAL,
      ecological_discussion TEXT,
      status TEXT NOT NULL DEFAULT 'Draft' CHECK (status IN ('Draft', 'Submitted', 'Needs Revision', 'Approved')),
      grade TEXT,
      lecturer_remarks TEXT,
      submitted_at TEXT,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      FOREIGN KEY (student_user_id) REFERENCES users(user_id),
      FOREIGN KEY (lecturer_user_id) REFERENCES users(user_id)
    );

    CREATE TABLE IF NOT EXISTS transect_plots (
      plot_id INTEGER PRIMARY KEY AUTOINCREMENT,
      report_id INTEGER NOT NULL,
      transect_code TEXT NOT NULL,
      plot_number INTEGER NOT NULL,
      coastal_zonation TEXT NOT NULL CHECK (coastal_zonation IN ('Seaward', 'Mid-Zone', 'Landward', 'Estuarine')),
      substrate_notes TEXT,
      FOREIGN KEY (report_id) REFERENCES field_reports(report_id)
    );

    CREATE TABLE IF NOT EXISTS plot_specimens (
      plot_id INTEGER NOT NULL,
      scan_id INTEGER NOT NULL,
      assigned_at TEXT NOT NULL DEFAULT (datetime('now')),
      PRIMARY KEY (plot_id, scan_id),
      FOREIGN KEY (plot_id) REFERENCES transect_plots(plot_id),
      FOREIGN KEY (scan_id) REFERENCES specimen_scans(scan_id)
    );

    CREATE TABLE IF NOT EXISTS audit_logs (
      log_id INTEGER PRIMARY KEY AUTOINCREMENT,
      admin_user_id INTEGER NOT NULL,
      action TEXT NOT NULL,
      details TEXT NOT NULL,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      FOREIGN KEY (admin_user_id) REFERENCES users(user_id)
    );

    CREATE TABLE IF NOT EXISTS model_training_runs (
      run_id INTEGER PRIMARY KEY AUTOINCREMENT,
      dataset_label TEXT NOT NULL,
      species_name TEXT NOT NULL,
      sample_count INTEGER NOT NULL,
      validation_accuracy REAL NOT NULL,
      status TEXT NOT NULL CHECK (status IN ('Published', 'Rolled Back')),
      notes TEXT NOT NULL,
      trained_by_admin_id INTEGER,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      FOREIGN KEY (trained_by_admin_id) REFERENCES users(user_id)
    );
  `);

  seedInitialBotanicalData();
}

function seedInitialBotanicalData(): void {
  const speciesCount = db.prepare('SELECT COUNT(*) as count FROM mangrove_species').get() as { count: number };
  if (speciesCount.count === 0) {
    const insertSpecies = db.prepare(`
      INSERT INTO mangrove_species (
        scientific_name, family, common_name, coastal_zonation,
        diagnostic_traits, root_type, leaf_shape, global_distribution, reference_image_path, is_active
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 1)
    `);

    const speciesSeed = [
      [
        'Rhizophora apiculata',
        'Rhizophoraceae',
        'Bakau Minyak',
        'Seaward',
        'Elliptic-oblong, dark glossy green above, pale green beneath with scattered black corky dots; acute apex with a distinct short mucronate spine (1–4 mm); reddish stipules and paired flowers directly in leaf axils.',
        'Tall arching stilt (prop) roots and aerial roots from lower branches',
        'Elliptic-oblong, mucronate apex',
        'Indo-West Pacific; abundant across Setiu Wetlands and EcoCare Kertih, Terengganu',
        '/src/assets/images/leaf_rhizophora_apiculata_1797255534981.jpg',
      ],
      [
        'Rhizophora mucronata',
        'Rhizophoraceae',
        'Bakau Kurap',
        'Estuarine',
        'Broadly elliptic to ovate, wider blade than R. apiculata; prominent recurved mucro at apex; dense black corky spots on lower leaf surface; cream flowers in branched 4–8 flowered inflorescences.',
        'Extensive branching stilt roots stabilizing soft estuarine mud',
        'Broadly elliptic, recurved mucronate tip',
        'Indo-West Pacific; common along riverbanks and tidal creeks in Terengganu',
        null,
      ],
      [
        'Bruguiera cylindrica',
        'Rhizophoraceae',
        'Berus-berus',
        'Mid-Zone',
        'Slender elliptic to oblong-lanceolate thin leathery leaves, bright fresh green, lacking black dots underneath; acute apex and cuneate base; smooth grey bark with small lenticels.',
        'Buttressed trunk with looping knee-like pneumatophores (root knees)',
        'Oblong-elliptic, acute apex',
        'Southeast Asia and Northern Australia; common on consolidated mid-intertidal clay',
        '/src/assets/images/leaf_bruguiera_cylindrica_1797255533613.jpg',
      ],
      [
        'Bruguiera gymnorhiza',
        'Rhizophoraceae',
        'Tumu Merah',
        'Mid-Zone',
        'Large elliptic-oblong leathery leaves (10–20 cm), deep green above, yellowish-green below with prominent reddish midrib and petiole; large solitary scarlet/pink calyx flowers.',
        'Fluted buttress base with prominent knee roots',
        'Large elliptic-oblong, acute to acuminate apex',
        'East Africa to Indo-West Pacific; mid-to-landward mangrove forests in Malaysia',
        null,
      ],
      [
        'Ceriops zippeliana',
        'Rhizophoraceae',
        'Tengar',
        'Mid-Zone',
        'Obovate glossy yellowish-green leathery leaves with rounded to slightly emarginate apex and decurrent base; compact upright crown; angled reddish-brown ribbed propagules.',
        'Short basal buttresses and small surface knee roots',
        'Obovate, rounded/emarginate apex',
        'Malay Peninsula, Borneo, and Philippines; inner mid-zone tidal flats',
        '/src/assets/images/leaf_ceriops_zippeliana_1797255533803.jpg',
      ],
      [
        'Avicennia rumphiana',
        'Acanthaceae',
        'Api-api Bulu',
        'Seaward',
        'Obovate-elliptic coriaceous leaves, dark olive-green and glabrous above, densely velvety golden-brown tomentose beneath; salt-excreting glands visible on lamina; rounded apex.',
        'Dense radiating cable roots bearing erect pencil-like pneumatophores',
        'Obovate-elliptic, rounded apex, velvety underside',
        'Peninsular Malaysia, Borneo, and New Guinea; pioneer seaward mudflats',
        '/src/assets/images/leaf_avicennia_rumphiana_1797255533188.jpg',
      ],
      [
        'Acrostichum speciosum',
        'Pteridaceae',
        'Piai Laso (Mangrove Fern)',
        'Landward',
        'Pinnate mangrove fern fronds up to 1.5 m; pinnae narrow, dark brownish-green with sharply acuminate tips; fertile terminal pinnae covered with dense rusty-brown sporangia beneath.',
        'Short creeping woody rhizome anchored in elevated humic mud',
        'Pinnate frond with acuminate lanceolate pinnae',
        'Tropical Asia to Australia; disturbed or landward mangrove fringes',
        null,
      ],
      [
        'Lumnitzera racemosa',
        'Combretaceae',
        'Teruntum Putih',
        'Landward',
        'Spirally arranged succulent obovate-spatulate leaves with characteristic apical notch (emarginate) and faintly crenulate margin; white axillary raceme flowers.',
        'Subsurface cable roots; rarely produces thin looped breathing roots',
        'Obovate-spatulate, notched emarginate apex',
        'East Africa to Indo-West Pacific; high-tide sandy-mud landward zones',
        null,
      ],
      [
        'Lumnitzera littorea',
        'Combretaceae',
        'Teruntum Merah',
        'Estuarine',
        'Fleshy narrow obovate leaves clustered at twig ends with notched apex and reddish petiole; bright scarlet tubular terminal flowers producing nectar for sunbirds.',
        'Slender knee-shaped pneumatophores on inundated muddy substrates',
        'Narrow obovate, fleshy, emarginate apex',
        'Tropical Asia and Northern Australia; well-drained estuarine and landward banks',
        null,
      ],
    ];

    for (const s of speciesSeed) {
      insertSpecies.run(...s);
    }
  }

  const quizCount = db.prepare('SELECT COUNT(*) as count FROM quiz_questions').get() as { count: number };
  if (quizCount.count === 0) {
    const getSpeciesId = (name: string) => {
      const row = db.prepare('SELECT species_id FROM mangrove_species WHERE scientific_name = ?').get(name) as { species_id: number } | undefined;
      return row ? row.species_id : null;
    };

    const insertQuiz = db.prepare(`
      INSERT INTO quiz_questions (species_id, prompt_text, specimen_image_path, answer_options_json, correct_option, explanation)
      VALUES (?, ?, ?, ?, ?, ?)
    `);

    const questions = [
      [
        getSpeciesId('Rhizophora apiculata'),
        'Which mangrove species is characterized by an elliptic-oblong leaf with a distinct pointed mucronate apex, black corky dots beneath, and tall arching stilt roots?',
        '/src/assets/images/leaf_rhizophora_apiculata_1797255534981.jpg',
        JSON.stringify([
          { key: 'A', text: 'Rhizophora apiculata (Bakau Minyak)' },
          { key: 'B', text: 'Avicennia rumphiana (Api-api Bulu)' },
          { key: 'C', text: 'Lumnitzera racemosa (Teruntum Putih)' },
          { key: 'D', text: 'Acrostichum speciosum (Piai Laso)' },
        ]),
        'A',
        'Rhizophora apiculata (Bakau Minyak) displays elliptic leaves with a short sharp mucronate tip, black dots on the abaxial surface, and prominent arching stilt roots.',
      ],
      [
        getSpeciesId('Avicennia rumphiana'),
        'Which diagnostic combination identifies Avicennia rumphiana in the seaward coastal zone?',
        '/src/assets/images/leaf_avicennia_rumphiana_1797255533188.jpg',
        JSON.stringify([
          { key: 'A', text: 'Arching stilt roots and shiny hairless leaves' },
          { key: 'B', text: 'Pencil-like pneumatophores and velvety golden-brown lower leaf surface' },
          { key: 'C', text: 'Pinnate fern fronds with rusty sporangia' },
          { key: 'D', text: 'Scarlet tubular flowers and notched fleshy leaves' },
        ]),
        'B',
        'Avicennia rumphiana (Api-api Bulu) uses upward pencil-like pneumatophores for root aeration and has a dense brownish velvety indumentum on the underside of its leaves.',
      ],
      [
        getSpeciesId('Bruguiera cylindrica'),
        'How do you distinguish Bruguiera cylindrica leaves from Rhizophora spp. during field sampling?',
        '/src/assets/images/leaf_bruguiera_cylindrica_1797255533613.jpg',
        JSON.stringify([
          { key: 'A', text: 'Presence of dense black corky spots underneath' },
          { key: 'B', text: 'Slender bright green blade lacking black dots underneath, paired with knee roots' },
          { key: 'C', text: 'Thick succulent leaves with a deep apical notch' },
          { key: 'D', text: 'Compound pinnate fronds along a creeping rhizome' },
        ]),
        'B',
        'Bruguiera cylindrica (Berus-berus) has slender, thin bright-green leaves without black dots underneath and develops looping knee roots rather than arching stilt roots.',
      ],
      [
        getSpeciesId('Ceriops zippeliana'),
        'Which Mid-Zone mangrove species exhibits obovate, glossy yellowish-green leathery leaves with a rounded apex?',
        '/src/assets/images/leaf_ceriops_zippeliana_1797255533803.jpg',
        JSON.stringify([
          { key: 'A', text: 'Acrostichum speciosum' },
          { key: 'B', text: 'Rhizophora mucronata' },
          { key: 'C', text: 'Ceriops zippeliana (Tengar)' },
          { key: 'D', text: 'Avicennia rumphiana' },
        ]),
        'C',
        'Ceriops zippeliana (Tengar) features obovate, leathery yellowish-green leaves with a rounded or slightly notched apex and compact upright crown.',
      ],
      [
        getSpeciesId('Lumnitzera racemosa'),
        'Which morphological feature is characteristic of both Lumnitzera racemosa and Lumnitzera littorea leaves?',
        null,
        JSON.stringify([
          { key: 'A', text: 'Sharp mucronate spine at the apex' },
          { key: 'B', text: 'Fleshy obovate-spatulate blade with a small notch (emarginate) at the apex' },
          { key: 'C', text: 'Velvety golden hairs on the underside' },
          { key: 'D', text: 'Opposite leaves exceeding 25 cm in length' },
        ]),
        'B',
        'Members of genus Lumnitzera (Teruntum) have spirally arranged, fleshy obovate leaves with a signature small notch at the rounded tip.',
      ],
      [
        getSpeciesId('Rhizophora mucronata'),
        'Compared to Rhizophora apiculata, how does Rhizophora mucronata (Bakau Kurap) differ in foliar and floral traits?',
        null,
        JSON.stringify([
          { key: 'A', text: 'Broader elliptic leaf with a longer recurved mucro and 4–8 flowered branched inflorescences' },
          { key: 'B', text: 'Pencil pneumatophores and salt crystals on upper lamina' },
          { key: 'C', text: 'Pinnate fronds growing exclusively on dry landward dikes' },
          { key: 'D', text: 'Reddish tubular flowers in terminal spikes' },
        ]),
        'A',
        'Rhizophora mucronata has noticeably broader leaves than R. apiculata and bears cream-white flowers in branched clusters rather than paired axillary buds.',
      ],
      [
        getSpeciesId('Acrostichum speciosum'),
        'Which mangrove associate documented in the MMB3243 EcoCare Kertih survey is a true pteridophyte fern occupying landward zones?',
        null,
        JSON.stringify([
          { key: 'A', text: 'Bruguiera gymnorhiza' },
          { key: 'B', text: 'Acrostichum speciosum (Piai Laso)' },
          { key: 'C', text: 'Ceriops zippeliana' },
          { key: 'D', text: 'Lumnitzera littorea' },
        ]),
        'B',
        'Acrostichum speciosum (Piai Laso) is a mangrove fern with pinnate fronds and fertile terminal pinnae bearing rusty-brown sporangia on elevated landward mud.',
      ],
      [
        getSpeciesId('Bruguiera gymnorhiza'),
        'Which mid-zone species displays large deep-green leaves with a reddish midrib/petiole and solitary scarlet calyx flowers?',
        null,
        JSON.stringify([
          { key: 'A', text: 'Bruguiera gymnorhiza (Tumu Merah)' },
          { key: 'B', text: 'Bruguiera cylindrica (Berus-berus)' },
          { key: 'C', text: 'Avicennia rumphiana (Api-api Bulu)' },
          { key: 'D', text: 'Lumnitzera racemosa (Teruntum Putih)' },
        ]),
        'A',
        'Bruguiera gymnorhiza (Tumu Merah) has large leathery leaves (10–20 cm) often tinged red along the petiole and midrib, and large solitary red-calyx flowers.',
      ],
      [
        null,
        'In foliar phenomics analysis (GLCM + HSV), what does a high GLCM Contrast value combined with lower Homogeneity typically indicate?',
        null,
        JSON.stringify([
          { key: 'A', text: 'Completely uniform waxy surface without visible venation' },
          { key: 'B', text: 'Strong intensity variations from prominent midrib, lateral venation, or surface indumentum' },
          { key: 'C', text: 'Higher chlorophyll hue angle exclusively' },
          { key: 'D', text: 'Leaf blade aspect ratio greater than 3.0' },
        ]),
        'B',
        'Gray-Level Co-occurrence Matrix (GLCM) Contrast measures local intensity differences between adjacent pixels, capturing prominent leaf venation and surface texture.',
      ],
      [
        null,
        'In UMT coastal transect biodiversity reporting (MMB3243), which index measures both species richness and relative abundance distribution using -sum(pi * ln(pi))?',
        null,
        JSON.stringify([
          { key: 'A', text: 'Simpson Dominance Index (D)' },
          { key: 'B', text: 'Shannon-Wiener Diversity Index (H′)' },
          { key: 'C', text: 'Foliar Aspect Ratio' },
          { key: 'D', text: 'GLCM Energy Metric' },
        ]),
        'B',
        'The Shannon-Wiener Diversity Index (H′ = -∑ pᵢ ln pᵢ) quantifies community diversity across transect plots by accounting for species richness and evenness.',
      ],
    ];

    for (const q of questions) {
      insertQuiz.run(...q);
    }
  }

  const whitelistCount = db.prepare('SELECT COUNT(*) as count FROM student_whitelists').get() as { count: number };
  if (whitelistCount.count === 0) {
    const insertWhitelist = db.prepare(`
      INSERT INTO student_whitelists (matric_no, semester, is_registered) VALUES (?, ?, 0)
    `);
    const sampleMatrics = ['S74256', 'S74102', 'S74319', 'S74408', 'S74512'];
    for (const m of sampleMatrics) {
      insertWhitelist.run(m, '2026/2027-1');
    }
  }

  const runCount = db.prepare('SELECT COUNT(*) as count FROM model_training_runs').get() as { count: number };
  if (runCount.count === 0) {
    db.prepare(`
      INSERT INTO model_training_runs (dataset_label, species_name, sample_count, validation_accuracy, status, notes, trained_by_admin_id)
      VALUES (?, ?, ?, ?, ?, ?, NULL)
    `).run(
      'terengganu_mangrove_baseline_v1',
      'All 9 Indexed Species',
      270,
      94.2,
      'Published',
      'Baseline GLCM + HSV + Morphometric classifier calibrated on Setiu Wetlands and EcoCare Kertih herbarium specimens.'
    );
  }
}
