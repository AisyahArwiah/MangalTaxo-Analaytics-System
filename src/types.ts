export type UserRole = 'PublicUser' | 'FSSMStudent' | 'FSSMLecturer' | 'Admin';

export interface AuthUser {
  user_id: number;
  full_name: string;
  email: string;
  role: 'FSSMStudent' | 'FSSMLecturer' | 'Admin';
  matric_no: string | null;
  staff_id: string | null;
  department: string | null;
  created_at: string;
}

export type CoastalZonation = 'Seaward' | 'Mid-Zone' | 'Landward' | 'Estuarine';

export interface MangroveSpecies {
  species_id: number;
  scientific_name: string;
  family: string;
  common_name: string;
  coastal_zonation: CoastalZonation;
  diagnostic_traits: string;
  root_type: string;
  leaf_shape: string;
  global_distribution: string | null;
  reference_image_path: string | null;
  is_active: number;
}

export interface HsvProfile {
  hue_mean: number;
  hue_std: number;
  sat_mean: number;
  sat_std: number;
  val_mean: number;
  val_std: number;
}

export interface GlcmTexture {
  contrast: number;
  homogeneity: number;
  energy: number;
  correlation: number;
}

export interface PhenomicMetrics {
  metric_id?: number;
  scan_id?: number;
  blade_length_cm: number;
  blade_width_cm: number;
  aspect_ratio: number;
  hsv_color_profile: HsvProfile;
  glcm_vein_texture: GlcmTexture;
}

export interface CandidatePrediction {
  scientific_name: string;
  common_name: string;
  confidence: number;
  rationale: string;
}

export interface SpecimenScan {
  scan_id: number;
  user_id: number | null;
  predicted_species_id: number;
  scientific_name: string;
  common_name: string;
  coastal_zonation: CoastalZonation;
  specimen_image_path: string;
  segmented_image_path: string;
  confidence_score: number;
  is_low_confidence: number;
  is_reference_scan: number;
  latitude: number | null;
  longitude: number | null;
  root_observation: string | null;
  top_candidates: CandidatePrediction[];
  ai_notes: string | null;
  scanned_at: string;
  metrics: PhenomicMetrics;
}

export interface QuizQuestionPublic {
  question_id: number;
  species_id: number | null;
  scientific_name?: string | null;
  prompt_text: string;
  specimen_image_path: string | null;
  answer_options: { key: 'A' | 'B' | 'C' | 'D'; text: string }[];
}

export interface QuizQuestionAdmin extends QuizQuestionPublic {
  correct_option: 'A' | 'B' | 'C' | 'D';
  explanation: string;
}

export interface TransectPlot {
  plot_id: number;
  report_id: number;
  transect_code: string;
  plot_number: number;
  coastal_zonation: CoastalZonation;
  substrate_notes: string | null;
  specimens: SpecimenScan[];
}

export interface SpeciesAbundance {
  species_id: number;
  scientific_name: string;
  common_name: string;
  count: number;
  relative_abundance_pct: number;
}

export interface FieldReport {
  report_id: number;
  student_user_id: number;
  student_name?: string;
  student_matric_no?: string;
  lecturer_user_id: number | null;
  lecturer_name?: string | null;
  course_code: string;
  study_site_name: string;
  shannon_index_h: number | null;
  simpson_index_d: number | null;
  pielou_evenness_j: number | null;
  ecological_discussion: string | null;
  status: 'Draft' | 'Submitted' | 'Needs Revision' | 'Approved';
  grade: string | null;
  lecturer_remarks: string | null;
  submitted_at: string | null;
  created_at: string;
  plots?: TransectPlot[];
  abundance_summary?: SpeciesAbundance[];
  total_specimens?: number;
}

export interface WhitelistEntry {
  whitelist_id: number;
  matric_no: string;
  semester: string;
  is_registered: number;
  registered_user_id: number | null;
  imported_at: string;
}

export interface SemesterPasscode {
  passcode_id: number;
  course_code: string;
  passcode: string;
  semester: string;
  is_active: number;
  created_by_admin_id: number;
  expires_at: string;
}

export interface ModelTrainingRun {
  run_id: number;
  dataset_label: string;
  species_name: string;
  sample_count: number;
  validation_accuracy: number;
  status: 'Published' | 'Rolled Back';
  notes: string;
  created_at: string;
}
