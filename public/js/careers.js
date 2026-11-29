// A broad catalogue of careers across every field. Students can also type any career not listed.
export const FIELDS = {
  'Technology': ['Software Engineer', 'Full Stack Developer', 'Frontend Developer', 'Backend Developer', 'Mobile App Developer', 'AI/ML Engineer', 'Data Scientist', 'Data Analyst', 'Data Engineer', 'Cloud Engineer', 'DevOps Engineer', 'Cybersecurity Analyst', 'Ethical Hacker', 'Blockchain Developer', 'Game Developer', 'Embedded Systems Engineer', 'IoT Engineer', 'Robotics Engineer', 'AR/VR Developer', 'Site Reliability Engineer', 'QA / Test Engineer', 'Database Administrator', 'Network Engineer', 'Prompt Engineer', 'Technical Writer'],
  'Design & Creative': ['UI/UX Designer', 'Product Designer', 'Graphic Designer', 'Fashion Designer', 'Interior Designer', 'Animator', 'Motion Graphics Designer', 'Illustrator', 'Industrial Designer', 'Game Artist', 'Photographer', 'Video Editor', 'Architect', 'Jewellery Designer'],
  'Engineering': ['Mechanical Engineer', 'Civil Engineer', 'Electrical Engineer', 'Electronics Engineer', 'Chemical Engineer', 'Aerospace Engineer', 'Automobile Engineer', 'Biomedical Engineer', 'Environmental Engineer', 'Petroleum Engineer', 'Structural Engineer', 'Mechatronics Engineer', 'Renewable Energy Engineer'],
  'Medicine & Health': ['Doctor (MBBS)', 'Surgeon', 'Dentist', 'Nurse', 'Pharmacist', 'Physiotherapist', 'Psychologist', 'Psychiatrist', 'Nutritionist / Dietitian', 'Medical Lab Technologist', 'Radiologist', 'Veterinarian', 'Public Health Specialist', 'Occupational Therapist', 'Ayurveda Doctor (BAMS)', 'Optometrist', 'Healthcare Administrator'],
  'Science & Research': ['Research Scientist', 'Biotechnologist', 'Microbiologist', 'Geneticist', 'Physicist', 'Chemist', 'Mathematician', 'Statistician', 'Astronomer', 'Environmental Scientist', 'Marine Biologist', 'Forensic Scientist', 'Neuroscientist', 'Climate Scientist', 'Agricultural Scientist'],
  'Business & Management': ['Product Manager', 'Business Analyst', 'Management Consultant', 'Marketing Manager', 'Digital Marketer', 'SEO Specialist', 'Sales Manager', 'HR Manager', 'Operations Manager', 'Supply Chain Manager', 'Entrepreneur / Startup Founder', 'Project Manager', 'Brand Manager', 'E-commerce Manager', 'Event Manager'],
  'Finance & Commerce': ['Chartered Accountant (CA)', 'Company Secretary (CS)', 'Cost Accountant (CMA)', 'Investment Banker', 'Financial Analyst', 'Stock Market Trader', 'Actuary', 'Economist', 'Tax Consultant', 'Auditor', 'Wealth Manager', 'Risk Analyst', 'Banker (PO / Clerk)', 'FinTech Specialist'],
  'Law & Public Policy': ['Lawyer / Advocate', 'Corporate Lawyer', 'Judge (Judicial Services)', 'Legal Advisor', 'Cyber Law Expert', 'Intellectual Property Lawyer', 'Public Policy Analyst', 'Diplomat (IFS)', 'Human Rights Advocate'],
  'Government & Defence': ['IAS Officer', 'IPS Officer', 'IRS Officer', 'State Civil Services Officer', 'Indian Army Officer', 'Indian Navy Officer', 'Indian Air Force Officer', 'Fighter Pilot', 'Railway Officer', 'SSC Officer', 'Police Sub-Inspector', 'Intelligence Officer'],
  'Media & Communication': ['Journalist', 'News Anchor', 'Content Writer', 'Copywriter', 'Social Media Manager', 'YouTuber / Content Creator', 'Public Relations Specialist', 'Film Director', 'Screenwriter', 'Radio Jockey', 'Podcaster', 'Editor / Publisher'],
  'Education': ['Teacher', 'Professor / Lecturer', 'Special Educator', 'Educational Counsellor', 'Instructional Designer', 'EdTech Content Creator', 'Career Counsellor', 'Librarian'],
  'Arts, Music & Performance': ['Musician', 'Music Producer', 'Singer', 'Actor', 'Dancer / Choreographer', 'Fine Artist', 'Theatre Artist', 'Sound Engineer', 'Voice-over Artist', 'Stand-up Comedian'],
  'Aviation, Travel & Hospitality': ['Commercial Pilot', 'Cabin Crew', 'Air Traffic Controller', 'Aircraft Maintenance Engineer', 'Hotel Manager', 'Chef', 'Travel & Tourism Manager', 'Merchant Navy Officer', 'Bakery & Pastry Chef'],
  'Sports & Fitness': ['Professional Athlete', 'Sports Coach', 'Fitness Trainer', 'Yoga Instructor', 'Sports Analyst', 'Sports Physiotherapist', 'Esports Player', 'Sports Manager'],
  'Agriculture & Environment': ['Agricultural Officer', 'Agronomist', 'Food Technologist', 'Dairy Technologist', 'Forest Officer (IFoS)', 'Horticulturist', 'Sustainability Consultant', 'Wildlife Conservationist'],
  'Social Impact': ['Social Worker', 'NGO Manager', 'Rural Development Officer', 'Counsellor', 'CSR Manager', 'Urban Planner'],
  'Skilled Trades': ['Electrician', 'Automobile Technician', 'Welder / Fabricator', 'Beautician / Makeup Artist', 'Tailor / Fashion Technician', 'Real Estate Agent', 'Solar Panel Technician'],
};

export const ALL_CAREERS = [...new Set(Object.values(FIELDS).flat())];

export function fieldOf(career) {
  for (const [f, list] of Object.entries(FIELDS)) if (list.includes(career)) return f;
  return 'Other';
}

export const TECH = new Set(FIELDS['Technology']);
export const isTech = (c) => TECH.has(c) || /developer|engineer|data|software|cyber|cloud|ai|ml|devops|program/i.test(c || '');

/** A text input with a searchable career list that also accepts anything typed. */
export function careerInput(id, value = '', placeholder = 'Search or type any career, e.g. Doctor, UI/UX Designer, IAS Officer') {
  return `<input class="input combo-input" id="${id}" data-combo="careers" value="${String(value).replace(/"/g, '&quot;')}" placeholder="${placeholder}" autocomplete="off">`;
}
