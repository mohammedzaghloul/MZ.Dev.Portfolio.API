import type { PersonalDetails } from './template-manifest';
import { DEFAULT_EXECUTIVE_PHOTO } from './default-person-photo';

/** One link on the resume. `value` is stored normalised; see `cv-links.ts`. */
export interface CvLink {
  type: string;
  value: string;
  label?: string;
}

export type CvPhotoShape = 'circle' | 'square' | 'rounded-square' | 'portrait' | 'rounded-portrait';

/** The profile photo. A URL, not bytes - the image lives in the uploads store. */
export interface CvPhoto {
  url: string;
  shape?: CvPhotoShape;
}

export interface CvCertificate {
  name: string;
  issuer?: string;
  issueDate?: string;
  url?: string;
  description?: string;
}

export interface CvData {
  fullName: string;
  title: string;
  location: string;
  phone: string;
  email: string;
  linkedin: string;
  summary: string;
  education: { degree: string; school: string; period: string; startDate?: string; endDate?: string; place: string; description?: string }[];
  languages: { name: string; level: 1 | 2 | 3 | 4 | 5 }[];
  skills: string[];
  experience: { role: string; company: string; period: string; startDate?: string; endDate?: string; place: string; bullets: string[]; description?: string; current?: boolean }[];
  projects: { name: string; company: string; period: string; place: string; bullets: string[]; description?: string; technologies?: string; projectUrl?: string; githubUrl?: string }[];
  certificates: (string | CvCertificate)[];
  courses: { title: string; institution: string; period: string; startDate?: string; endDate?: string; place: string; description?: string }[];

  /**
   * Additive fields. Every one of them is optional and defaults to empty, so a
   * document written before they existed decodes to exactly the same thing it
   * always did.
   *
   * Whether any of them is *shown* is the template manifest's decision, not
   * this document's. Data for a field the current template cannot render is
   * still here, and returns with a template that can.
   */
  photo?: CvPhoto;
  personalDetails?: PersonalDetails;
  links?: CvLink[];
}

export const SAMPLE_CV: CvData = {
  fullName: 'Élodie Martin',
  title: 'Marketing Director',
  location: 'Paris, France',
  phone: '+33 6 42 18 73 95',
  email: 'elodie.martin@email.com',
  linkedin: 'linkedin.com/in/elodie-martin',
  summary:
    'Senior marketing leader with 14 years of experience building regional growth strategies for technology, SaaS, and consumer service brands. Strong background in brand positioning, demand generation, lifecycle marketing, and cross-functional team leadership. Proven ability to align marketing investment with commercial priorities across European markets.',
  education: [
    { degree: 'Executive MBA', school: 'HEC Paris', period: '2018 – 2020', place: 'Jouy-en-Josas, France' },
    { degree: 'Master’s in Marketing and Brand Strategy', school: 'NEOMA Business School', period: '2008 – 2010', place: 'Reims, France' },
    { degree: 'Bachelor’s in Business Administration', school: 'Université Paris-Dauphine', period: '2005 – 2008', place: 'Paris, France' },
  ],
  languages: [
    { name: 'French', level: 5 },
    { name: 'English', level: 4 },
    { name: 'Spanish', level: 3 },
  ],
  skills: ['Marketing Strategy', 'Demand Generation', 'Brand Positioning', 'Lifecycle Marketing', 'Team Leadership', 'Budget Management', 'Revenue Reporting', 'Executive Stakeholder Management'],
  experience: [
    {
      role: 'Marketing Director', company: 'LumoTech', period: '01/2021 – Present', place: 'Paris, France',
      bullets: [
        'Directed marketing strategy across France, Spain and Benelux markets.',
        'Increased qualified pipeline by aligning campaign planning with regional sales priorities.',
        'Built a 16-person marketing team covering demand generation, content, events, and analytics.',
        'Introduced quarterly performance reviews linking budget allocation to channel-level revenue contribution.',
      ],
    },
    {
      role: 'Head of Marketing', company: 'Nova Services', period: '03/2017 – 12/2020', place: 'Lyon, France',
      bullets: [
        'Led brand repositioning supporting expansion from mid-market clients into enterprise accounts.',
        'Developed integrated campaign frameworks used across digital, partner, and field marketing teams.',
        'Improved customer retention programs through lifecycle segmentation and personalized content journeys.',
        'Managed annual marketing budgets while strengthening reporting accuracy for executive leadership.',
      ],
    },
    {
      role: 'Marketing Lead', company: 'Atelier Digital', period: '09/2013 – 02/2017', place: 'Paris, France',
      bullets: [
        'Oversaw multi-channel acquisition campaigns for retail and tech clients.',
        'Partnered with product teams to refine messaging for new service launches.',
        'Mentored junior marketers on campaign planning and client communication.',
      ],
    },
    {
      role: 'Marketing Specialist', company: 'Groupe Solaire', period: '07/2010 – 08/2013', place: 'Paris, France',
      bullets: [
        'Produced reports highlighting audience trends and conversion gaps.',
        'Coordinated trade show communications, sales collateral, and lead follow-up.',
        'Supported website updates to improve clarity, consistency, search visibility.',
      ],
    },
  ],
  projects: [
    {
      name: 'European Growth Operating Model', company: 'LumoTech', period: '2022 – 2023', place: 'Paris, France',
      bullets: [
        'Designed standardized planning process connecting campaign objectives, regional budgets, and pipeline targets.',
        'Established shared reporting dashboards adopted by marketing, sales, and finance leadership.',
      ],
    },
    {
      name: 'Brand Repositioning Program', company: 'Nova Services', period: '2018 – 2020', place: 'Lyon, France',
      bullets: [
        'Led market research, messaging development, and executive workshops for enterprise-focused positioning.',
        'Coordinated launch activities across web, sales enablement, events, and customer communications.',
      ],
    },
  ],
  certificates: ['Google Analytics Certification', 'HubSpot Inbound Marketing Certification', 'Digital Marketing Leadership Certificate'],
  courses: [],
};

export const WALAA_CV: CvData = {
  fullName: 'Walaa Zakaria Mohamed Noah',
  title: 'Clinical Pharmacist | Hospital Manager | Quality & Infection Control Supervisor',
  location: 'El-Dahriya – Sherbin – Dakahlia, Egypt',
  phone: '+20 11 40935886',
  email: 'zakriawalaa92@gmail.com',
  linkedin: '',
  summary:
    'Clinical Pharmacist and Healthcare Administration Professional seeking a good opportunity in a reputable healthcare organization where I can use my experience in hospital management, quality supervision, infection control, and pharmacy operations to improve healthcare services and develop my career.',
  education: [
    {
      degree: 'Bachelor of Pharmacy',
      school: 'Faculty of Pharmacy, October 6 University',
      period: '2004/09 – 2009/07',
      startDate: '2004/09',
      endDate: '2009/07',
      place: 'Giza, Egypt',
      description:
        'Graduated with a Bachelor of Pharmacy from October 6 University in July 2009, with a strong foundation in pharmaceutical sciences and healthcare practice.'
    }
  ],
  languages: [
    { name: 'Arabic', level: 5 },
    { name: 'English', level: 3 }
  ],
  skills: [
    'Communication Skills',
    'Hospital Administration',
    'Quality Management',
    'Infection Control',
    'Clinical Pharmacy',
    'Patient Safety',
    'Team Leadership',
    'Computer Skills: Very good at MS Office',
    'Attention to Details',
    'Effective Interpersonal Skills'
  ],
  experience: [
    {
      role: 'Hospital Manager & Pharmacist',
      company: 'Arab El Tell Hospital',
      period: '2018/01 – 2025/12',
      startDate: '2018/01',
      endDate: '2025/12',
      place: 'Abu El Nomros, Giza, Egypt',
      bullets: []
    },
    {
      role: 'Infection Control Supervisor',
      company: 'Abu El Nomros Health Administration',
      period: '2020/01 – 2024/12',
      startDate: '2020/01',
      endDate: '2024/12',
      place: 'Abu El Nomros, Giza, Egypt',
      bullets: []
    },
    {
      role: 'Quality Supervisor',
      company: 'Abu El Nomros Health Administration',
      period: '2013/01 – 2018/12',
      startDate: '2013/01',
      endDate: '2018/12',
      place: 'Abu El Nomros, Giza, Egypt',
      bullets: []
    },
    {
      role: 'Pharmacy Owner',
      company: 'Walaa Zakaria Pharmacy',
      period: 'Present',
      startDate: 'Present',
      endDate: '',
      place: 'Tamooh, Abu El Nomros, Giza, Egypt',
      bullets: []
    }
  ],
  projects: [],
  certificates: [],
  courses: [
    {
      title: 'Family Counseling Training Course',
      institution: 'Giza Health Affairs Directorate',
      period: '2024/12',
      startDate: '2024/12',
      endDate: '',
      place: 'Giza, Egypt',
      description:
        'Training in family counseling principles, communication skills, guidance techniques, and problem-solving approaches.'
    },
    {
      title: 'Hospital Management Training Course',
      institution: 'Giza Health Affairs Directorate',
      period: '2021/12',
      startDate: '2021/12',
      endDate: '',
      place: 'Egypt',
      description:
        'Training in hospital administration, healthcare operations, service quality, patient safety, and management practices.'
    }
  ],
  photo: {
    url: DEFAULT_EXECUTIVE_PHOTO,
    shape: 'circle'
  },
  personalDetails: {
    nationality: 'Egyptian'
  }
};

