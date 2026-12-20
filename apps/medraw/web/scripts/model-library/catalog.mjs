// Curated medical models built from BodyParts3D (CC BY 4.0). Each entry lists the anatomy concepts
// (FMA ids from the dataset's PART-OF tree) or name patterns whose parts make up the model.
export const SOURCE = {
  name: 'BodyParts3D',
  license: 'CC BY 4.0',
  licenseUrl: 'https://creativecommons.org/licenses/by/4.0/',
  attribution: 'BodyParts3D, © The Database Center for Life Science licensed under CC Attribution 4.0 International',
  sourceUrl: 'https://dbarchive.biosciencedbc.jp/en/bodyparts3d/download.html',
  changes: 'Converted to glTF, grouped into organs, coloured by tissue type, compressed. Changes by ZenoHosp.',
};

export const MODELS = [
  { id: 'heart', title: 'Heart', category: 'Cardiovascular', concepts: ['FMA7088'],
    keywords: { en: ['heart', 'cardiac', 'cardiology', 'coronary', 'ventricle', 'atrium'], hi: ['दिल', 'हृदय'], ta: ['இதயம்'] } },
  { id: 'brain', title: 'Brain', category: 'Nervous system', concepts: ['FMA50801'],
    keywords: { en: ['brain', 'neuro', 'cerebrum', 'cerebellum', 'brainstem'], hi: ['मस्तिष्क', 'दिमाग'], ta: ['மூளை'] } },
  { id: 'lungs', title: 'Airways and lung vessels', category: 'Respiratory', concepts: ['FMA7309', 'FMA7310', 'FMA7394'],
    keywords: { en: ['lung', 'lungs', 'trachea', 'bronchi', 'respiratory', 'pulmonology'], hi: ['फेफड़े'], ta: ['நுரையீரல்'] } },
  { id: 'liver', title: 'Liver', category: 'Digestive', concepts: ['FMA7197'],
    keywords: { en: ['liver', 'hepatic', 'hepatology'], hi: ['यकृत', 'जिगर'], ta: ['கல்லீரல்'] } },
  { id: 'digestive', title: 'Stomach and intestines', category: 'Digestive', concepts: ['FMA7131', 'FMA7148', 'FMA7200', 'FMA7201', 'FMA7198'],
    keywords: { en: ['stomach', 'intestine', 'bowel', 'esophagus', 'pancreas', 'gastro', 'digestive'], hi: ['पेट', 'आंत'], ta: ['வயிறு', 'குடல்'] } },
  { id: 'kidneys', title: 'Kidneys and bladder', category: 'Urinary', concepts: ['FMA7204', 'FMA7205', 'FMA15900'], names: [/ureter/i],
    keywords: { en: ['kidney', 'renal', 'bladder', 'ureter', 'urology', 'nephrology'], hi: ['गुर्दा', 'किडनी'], ta: ['சிறுநீரகம்'] } },
  { id: 'skull', title: 'Skull', category: 'Skeleton', concepts: ['FMA46565'],
    keywords: { en: ['skull', 'cranium', 'mandible', 'jaw', 'head'], hi: ['खोपड़ी'], ta: ['மண்டை ஓடு'] } },
  { id: 'spine', title: 'Spine', category: 'Skeleton', concepts: ['FMA13478'],
    keywords: { en: ['spine', 'vertebra', 'vertebral column', 'back', 'cervical', 'thoracic', 'lumbar'], hi: ['रीढ़'], ta: ['முதுகெலும்பு'] } },
  { id: 'lumbar-spine', title: 'Lumbar spine', category: 'Skeleton', concepts: ['FMA16203'],
    keywords: { en: ['lumbar', 'lower back', 'vertebra', 'disc'], hi: ['कमर की रीढ़'], ta: ['இடுப்பு முதுகெலும்பு'] } },
  { id: 'rib-cage', title: 'Rib cage', category: 'Skeleton', concepts: ['FMA7480'],
    keywords: { en: ['rib', 'ribs', 'sternum', 'thorax', 'chest'], hi: ['पसली'], ta: ['விலா எலும்பு'] } },
  { id: 'pelvis', title: 'Pelvis', category: 'Skeleton', concepts: ['FMA16580'],
    keywords: { en: ['pelvis', 'hip bone', 'sacrum'], hi: ['श्रोणि'], ta: ['இடுப்பெலும்பு'] } },
  { id: 'knee', title: 'Knee joint (right)', category: 'Skeleton',
    names: [/^right (femur|tibia|fibula|patella)$/i, /right knee/i],
    keywords: { en: ['knee', 'joint', 'femur', 'tibia', 'patella', 'orthopaedics'], hi: ['घुटना'], ta: ['முழங்கால்'] } },
  { id: 'hand', title: 'Hand (right)', category: 'Skeleton', concepts: ['FMA9713'],
    keywords: { en: ['hand', 'wrist', 'fingers', 'carpal'], hi: ['हाथ'], ta: ['கை'] } },
  { id: 'foot', title: 'Foot (right)', category: 'Skeleton', concepts: ['FMA11343'],
    keywords: { en: ['foot', 'ankle', 'toes', 'tarsal'], hi: ['पैर'], ta: ['பாதம்'] } },
  { id: 'eye', title: 'Eye (left)', category: 'Sense organs', concepts: ['FMA54450'],
    keywords: { en: ['eye', 'eyeball', 'ophthalmology', 'orbit'], hi: ['आंख'], ta: ['கண்'] } },
  { id: 'skeleton', title: 'Axial skeleton', category: 'Skeleton', concepts: ['FMA23876'],
    keywords: { en: ['skeleton', 'bones', 'skull', 'spine', 'ribs', 'pelvis', 'trunk'], hi: ['कंकाल'], ta: ['எலும்புக்கூடு'] } },
];

// Tissue look, first match wins: [name pattern, base colour, roughness, clearcoat].
// Colours follow fresh-tissue references (not textbook primaries); clearcoat gives soft tissue its wet sheen,
// bone stays matte. Arteries and veins keep the red / blue teaching convention, toned down.
export const TISSUES = [
  // Organ tissue whose names contain "venous"/"segment" must be matched before the vessel rules below.
  [/hepatovenous segment|lobe of liver|^liver$/i, 0x6b2d24, 0.38, 0.7],
  [/biliary|bile duct|gallbladder|cystic duct|hepatic duct/i, 0x6f8a3c, 0.4, 0.55],
  [/trachea|bronch/i, 0xd9dfe2, 0.4, 0.5],
  [/coronary sinus|cardiac vein|\bvein\b|\bvena\b|venous|pulmonary vein/i, 0x3d5c94, 0.38, 0.55],
  [/artery|aorta|arterial|pulmonary trunk|arch of/i, 0xa3211f, 0.34, 0.65],
  [/nerve|chiasm|tract\b/i, 0xe3cf8a, 0.5, 0.3],
  [/cartilage|menisc|intervertebral disk|intervertebral disc|symphysis/i, 0xc9d8de, 0.34, 0.6],
  [/vertebra|rib\b|sternum|femur|tibia|fibula|patella|bone|mandible|maxilla|sacrum|coccyx|phalanx|metacarpal|metatarsal|carpal|tarsal|clavicle|scapula|humerus|radius|ulna|calcaneus|talus|cuboid|cuneiform|navicular|hamate|capitate|lunate|scaphoid|trapez|pisiform|triquetr|hyoid|vomer|concha|atlas|axis|manubrium|xiphoid|tooth|incisor|molar|canine/i, 0xd9d0bc, 0.72, 0.06],
  [/ventricle|atrium|auricle|myocard|papillary|septum|trabecula|heart|valve|cusp|chorda/i, 0x7d2b2e, 0.42, 0.6],
  [/lung|lobe of (right|left) lung|segment/i, 0xc98f8c, 0.55, 0.35],
  [/kidney|renal/i, 0x7a352e, 0.4, 0.6],
  [/bladder|ureter/i, 0xd8b98a, 0.45, 0.5],
  [/stomach|esophagus|duoden|jejun|ileum|intestin|colon|cecum|rectum|appendix/i, 0xc48d7e, 0.45, 0.55],
  [/pancrea/i, 0xdcc49a, 0.5, 0.45],
  [/gyrus|lobule|cortex|cerebr|cuneus|insula|operculum|pole/i, 0xc9a093, 0.5, 0.45],
  [/cerebell|pons|medulla|midbrain|thalam|hypothalam|caudate|putamen|pallid|hippocamp|amygdal|callosum|fornix|ventricle of brain|colliculus|peduncle/i, 0xb98a80, 0.5, 0.45],
  [/lens|cornea|sclera|iris|retina|vitreous|eyeball/i, 0xe4e9ec, 0.12, 0.9],
  [/muscle|rectus|oblique|levator/i, 0x9c3f3c, 0.5, 0.4],
];
export const DEFAULT_TISSUE = [0xc2918a, 0.5, 0.4];
