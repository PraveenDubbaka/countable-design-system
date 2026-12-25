export interface ClientEngagement {
 id: string;
 type: string;
 periodEnd: string;
 status: 'In Progress' | 'New' | 'Completed' | 'Archived';
 hasRF?: boolean;
 dateCreated: string;
}

export interface Client {
 id: string;
 clientCode?: string; // typed on Add New Client ("" when left blank); the Client ID column shows it, id stays the internal route key
 entityName: string;
 legalEntityName: string;
 entityType: string;
 status: 'Accepted' | 'Invite Now' | 'Pending' | 'Archived';
 integration: 'xero' | 'quickbooks' | 'connect' | 'none';
 contactName: string;
 contactPerson: string;
 engagementPartner: string;
 email: string;
 repository: string;
 assignedPartner: string;
 assignedTeam: string | null;
 businessPhone: string | null;
 cellPhone: string | null;
 engagements: ClientEngagement[];
 clientCountry: "ca" | "us";
 industryType?: string;
 groupName?: string;
 incorporationDate?: string;
 // Add New Client V3 fields
 dbaName?: string;
 dbaDisplay?: string;
 nameOnDeliverables?: "legal" | "operating" | "both"; // chosen in AddNewClientV2; CreateNewEngagement follows it
 subCorpType?: string; // the Corporation / Partnership / Trust type chosen in AddNewClientV2 (AddNewClientV3 saves the same choice as subType)
 naicsCode?: string; // typed next to a "not listed" industry in AddNewClientV2
 subType?: string;
 jurisdiction?: string;
 fiscalYearEnd?: string;
 naics?: string;
 industryDescription?: string;
 engagementManager?: string;
 reportingFramework?: string;
 accountingSoftware?: string;
 businessNumber?: string;
 gstRegistered?: string; // old US "Sales Tax Registered" flag: no longer written (the sales tax permit in stateTaxAccounts replaces it), still read for old data
 craAccounts?: { number: string; label: string }[];
 stateTaxAccounts?: { type: "income" | "payroll" | "sales"; number: string }[]; // US only, saved by AddNewClientV2 in this order; the EIN is businessNumber
 address?: { line1: string; line2: string; city: string; region: string; postal: string };
 mailingSame?: boolean;
 mailingAddress?: { line1: string; line2: string; city: string; region: string; postal: string };
 website?: string;
 // roles: old data only (Primary contact / Signing officer were removed from the Client Team); nothing shows, edits or writes them any more
 people?: { id: string; name: string; firstName?: string; lastName?: string; title: string; roles?: string[]; email: string; phone: string; portalAccess: boolean; userType?: "internal" | "external"; access?: "admin" | "user" | "normal" }[];
}

export const clientsData: Client[] = [
 {
  id: 'DEMO-NPM',
  entityName: 'Northline Precision',
  legalEntityName: 'Northline Precision Manufacturing Inc.',
  entityType: 'Corporation (CCPC)',
  status: 'Accepted',
  integration: 'quickbooks',
  contactName: 'Northline Demo',
  contactPerson: 'R. Chandra',
  engagementPartner: 'R. Chandra',
  email: 'demo@northlineprecision.ca',
  repository: 'Repository',
  assignedPartner: 'R. Chandra',
  assignedTeam: 'Audit Team',
  businessPhone: '905-555-0142',
  cellPhone: null,
  clientCountry: 'ca',
  groupName: 'Northline Holdings',
  industryType: 'Manufacturing',
  engagements: [
   { id: 'AUD-NPM-Dec312025', type: 'Audit (AUD)', periodEnd: 'Dec 31, 2025', status: 'In Progress', hasRF: false, dateCreated: 'Jul 27, 2026 09:00 AM' },
  ],
  people: [
   { id: 'P1', firstName: 'Northline', lastName: 'Demo', name: 'Northline Demo', title: 'Controller', roles: ['Primary contact'], email: 'demo@northlineprecision.ca', phone: '(905) 555-0142', userType: 'internal', access: 'admin', portalAccess: false },
   { id: 'P2', firstName: 'Kavita', lastName: 'Menon', name: 'Kavita Menon', title: 'VP Finance', roles: ['Signing officer'], email: 'kavita@northlineprecision.ca', phone: '(905) 555-0143', userType: 'internal', access: 'admin', portalAccess: false },
   { id: 'P3', firstName: 'Owen', lastName: 'Bradley', name: 'Owen Bradley', title: 'Plant Accountant', roles: [], email: 'owen@northlineprecision.ca', phone: '(905) 555-0147', userType: 'internal', access: 'user', portalAccess: false },
   { id: 'P4', firstName: 'Helena', lastName: 'Voss', name: 'Helena Voss', title: 'Bookkeeper', roles: [], email: 'helena@northlineprecision.ca', phone: '(905) 555-0151', userType: 'external', access: 'user', portalAccess: false },
  ],
 },
 {
  id: 'CR001',
  entityName: 'CR tickets',
  legalEntityName: 'CR Tickets Inc.',
  entityType: 'Corporation',
  status: 'Accepted',
  integration: 'xero',
  contactName: 'Cr Tickets',
  contactPerson: 'Chris Roberts',
  engagementPartner: 'R. Chandra',
  email: 'crtick@yopmail.com',
  repository: 'Repository',
  assignedPartner: 'Cpt',
  assignedTeam: null,
  businessPhone: null,
  cellPhone: null,
  clientCountry: 'ca',
  groupName: 'Northline Holdings',
  industryType: 'Entertainment',
  engagements: [
   { id: 'AUD-CRT-Dec312024', type: 'Audit (AUD)', periodEnd: 'Dec 31, 2024', status: 'In Progress', dateCreated: 'Jan 15, 2025 09:00 AM' },
   { id: 'AUD-CRT-Dec312023', type: 'Audit (AUD)', periodEnd: 'Dec 31, 2023', status: 'Completed', dateCreated: 'Jan 10, 2024 11:00 AM' },
   { id: 'COM-CRT-Dec312022', type: 'Compilation (COM)', periodEnd: 'Dec 31, 2022', status: 'Archived', dateCreated: 'Feb 01, 2023 08:30 AM' },
   { id: 'COM-CRT-Dec312021', type: 'Compilation (COM)', periodEnd: 'Dec 31, 2021', status: 'Archived', dateCreated: 'Mar 12, 2022 10:15 AM' },
  ],
  people: [
   { id: 'P1', firstName: 'Cr', lastName: 'Tickets', name: 'Cr Tickets', title: 'Finance Manager', roles: ['Primary contact'], email: 'crtick@yopmail.com', phone: '(416) 555-0112', userType: 'internal', access: 'admin', portalAccess: false },
   { id: 'P2', firstName: 'Chris', lastName: 'Roberts', name: 'Chris Roberts', title: 'Controller', roles: ['Signing officer'], email: 'chris.roberts@yopmail.com', phone: '(416) 555-0113', userType: 'internal', access: 'user', portalAccess: false },
   { id: 'P3', firstName: 'Dana', lastName: 'Whitfield', name: 'Dana Whitfield', title: 'Box Office Accountant', roles: [], email: 'dana.whitfield@yopmail.com', phone: '(416) 555-0114', userType: 'external', access: 'user', portalAccess: false },
  ],
 },
 {
  id: 'CR002',
  entityName: 'CSV client 41',
  legalEntityName: 'CSV Client 41 Ltd.',
  entityType: 'Corporation',
  status: 'Invite Now',
  integration: 'connect',
  contactName: 'Automation Team',
  contactPerson: 'Amanda Chen',
  engagementPartner: 'R. Chandra',
  email: 'csvclient41@yopmail.com',
  repository: 'Repository',
  assignedPartner: 'Cpt',
  assignedTeam: null,
  businessPhone: null,
  cellPhone: null,
  clientCountry: 'ca',
  industryType: 'Technology',
  engagements: [
   { id: 'COM-CSV-Dec312024', type: 'Compilation (COM)', periodEnd: 'Dec 31, 2024', status: 'In Progress', dateCreated: 'Dec 20, 2024 02:00 PM' },
   { id: 'COM-CSV-Dec312023', type: 'Compilation (COM)', periodEnd: 'Dec 31, 2023', status: 'Archived', dateCreated: 'Jan 05, 2024 09:45 AM' },
  ],
  people: [
   { id: 'P1', firstName: 'Automation', lastName: 'Team', name: 'Automation Team', title: 'Operations Lead', roles: ['Primary contact'], email: 'csvclient41@yopmail.com', phone: '(416) 555-0121', userType: 'internal', access: 'admin', portalAccess: false },
   { id: 'P2', firstName: 'Amanda', lastName: 'Chen', name: 'Amanda Chen', title: 'Finance Manager', roles: ['Signing officer'], email: 'amanda.chen@yopmail.com', phone: '(416) 555-0122', userType: 'internal', access: 'user', portalAccess: false },
  ],
 },
 {
  id: 'CR003',
  entityName: 'Source 41',
  legalEntityName: 'Source 41 Technologies Inc.',
  entityType: 'Corporation',
  status: 'Invite Now',
  integration: 'xero',
  contactName: 'Automation Team',
  contactPerson: 'Sarah Mitchell',
  engagementPartner: 'Praveen D.',
  email: 'source41@yopmail.com',
  repository: 'Repository',
  assignedPartner: 'Cpt',
  assignedTeam: null,
  businessPhone: '(416) 555-0134',
  cellPhone: null,
  clientCountry: 'ca',
  industryType: 'Technology',
  engagements: [
   { id: 'AUD-S41-Mar312025', type: 'Audit (AUD)', periodEnd: 'Mar 31, 2025', status: 'In Progress', dateCreated: 'Apr 10, 2025 10:00 AM' },
   { id: 'AUD-S41-Mar312024', type: 'Audit (AUD)', periodEnd: 'Mar 31, 2024', status: 'Completed', dateCreated: 'Apr 08, 2024 09:30 AM' },
   { id: 'AUD-S41-Mar312023', type: 'Audit (AUD)', periodEnd: 'Mar 31, 2023', status: 'Archived', dateCreated: 'Apr 05, 2023 11:00 AM' },
   { id: 'COM-S41-Dec312022', type: 'Compilation (COM)', periodEnd: 'Dec 31, 2022', status: 'Archived', dateCreated: 'Jan 20, 2023 08:00 AM' },
  ],
  people: [
   { id: 'P1', firstName: 'Automation', lastName: 'Team', name: 'Automation Team', title: 'Engineering Manager', roles: ['Primary contact'], email: 'source41@yopmail.com', phone: '(416) 555-0134', userType: 'internal', access: 'admin', portalAccess: false },
   { id: 'P2', firstName: 'Sarah', lastName: 'Mitchell', name: 'Sarah Mitchell', title: 'Chief Financial Officer', roles: ['Signing officer'], email: 'sarah.mitchell@yopmail.com', phone: '(416) 555-0135', userType: 'internal', access: 'admin', portalAccess: false },
   { id: 'P3', firstName: 'Jason', lastName: 'Park', name: 'Jason Park', title: 'Accounting Analyst', roles: [], email: 'jason.park@yopmail.com', phone: '(416) 555-0136', userType: 'internal', access: 'user', portalAccess: false },
   { id: 'P4', firstName: 'Linda', lastName: 'Okoro', name: 'Linda Okoro', title: 'Tax Advisor', roles: [], email: 'linda.okoro@yopmail.com', phone: '(416) 555-0137', userType: 'external', access: 'user', portalAccess: false },
  ],
 },
 {
  id: 'CR004',
  entityName: 'Xero Vizhen',
  legalEntityName: 'Xero Vizhen Consulting Corp.',
  entityType: 'Corporation',
  status: 'Invite Now',
  integration: 'xero',
  contactName: 'Xero Vizhen',
  contactPerson: 'Victor Zhang',
  engagementPartner: 'R. Chandra',
  email: 'xerov@yopmail.com',
  repository: 'Repository',
  assignedPartner: 'Cpt',
  assignedTeam: null,
  businessPhone: null,
  cellPhone: null,
  clientCountry: 'ca',
  industryType: 'Consulting',
  engagements: [
   { id: 'COM-XV-Jun302025', type: 'Compilation (COM)', periodEnd: 'Jun 30, 2025', status: 'In Progress', dateCreated: 'Jul 15, 2025 03:00 PM' },
   { id: 'COM-XV-Jun302024', type: 'Compilation (COM)', periodEnd: 'Jun 30, 2024', status: 'In Progress', hasRF: true, dateCreated: 'Jul 12, 2024 02:30 PM' },
   { id: 'COM-XV-Jun302023', type: 'Compilation (COM)', periodEnd: 'Jun 30, 2023', status: 'Completed', dateCreated: 'Jul 10, 2023 10:00 AM' },
   { id: 'COM-XV-Jun302022', type: 'Compilation (COM)', periodEnd: 'Jun 30, 2022', status: 'Archived', dateCreated: 'Jul 08, 2022 09:00 AM' },
   { id: 'COM-XV-Jun302021', type: 'Compilation (COM)', periodEnd: 'Jun 30, 2021', status: 'Archived', dateCreated: 'Jul 06, 2021 08:00 AM' },
   { id: 'COM-XV-Jun302020', type: 'Compilation (COM)', periodEnd: 'Jun 30, 2020', status: 'Archived', dateCreated: 'Jul 04, 2020 08:00 AM' },
   { id: 'COM-XV-Jun302019', type: 'Compilation (COM)', periodEnd: 'Jun 30, 2019', status: 'Archived', dateCreated: 'Jul 02, 2019 08:00 AM' },
  ],
  people: [
   { id: 'P1', firstName: 'Xero', lastName: 'Vizhen', name: 'Xero Vizhen', title: 'Managing Consultant', roles: ['Primary contact'], email: 'xerov@yopmail.com', phone: '(604) 555-0141', userType: 'internal', access: 'admin', portalAccess: false },
   { id: 'P2', firstName: 'Victor', lastName: 'Zhang', name: 'Victor Zhang', title: 'Finance Director', roles: ['Signing officer'], email: 'victor.zhang@yopmail.com', phone: '(604) 555-0142', userType: 'internal', access: 'user', portalAccess: false },
   { id: 'P3', firstName: 'Amrit', lastName: 'Gill', name: 'Amrit Gill', title: 'Bookkeeper', roles: [], email: 'amrit.gill@yopmail.com', phone: '(604) 555-0143', userType: 'external', access: 'user', portalAccess: false },
  ],
 },
 {
  id: 'CR005',
  entityName: 'FST',
  legalEntityName: 'FST Financial Services Ltd.',
  entityType: 'Corporation',
  status: 'Accepted',
  integration: 'xero',
  contactName: 'Fs Temps',
  contactPerson: 'Frank Summers',
  engagementPartner: 'R. Chandra',
  email: 'fst@yopmail.com',
  repository: 'Repository',
  assignedPartner: 'Cpt',
  assignedTeam: null,
  businessPhone: '(604) 555-0198',
  cellPhone: null,
  clientCountry: 'ca',
  industryType: 'Financial Services',
  engagements: [
   { id: 'AUD-FST-Dec312024', type: 'Audit (AUD)', periodEnd: 'Dec 31, 2024', status: 'In Progress', dateCreated: 'Jan 20, 2025 08:00 AM' },
   { id: 'AUD-FST-Dec312023', type: 'Audit (AUD)', periodEnd: 'Dec 31, 2023', status: 'Completed', dateCreated: 'Jan 18, 2024 09:00 AM' },
   { id: 'AUD-FST-Dec312022', type: 'Audit (AUD)', periodEnd: 'Dec 31, 2022', status: 'Archived', dateCreated: 'Jan 15, 2023 10:00 AM' },
  ],
  people: [
   { id: 'P1', firstName: 'Fs', lastName: 'Temps', name: 'Fs Temps', title: 'Operations Manager', roles: ['Primary contact'], email: 'fst@yopmail.com', phone: '(604) 555-0198', userType: 'internal', access: 'admin', portalAccess: false },
   { id: 'P2', firstName: 'Frank', lastName: 'Summers', name: 'Frank Summers', title: 'Chief Compliance Officer', roles: ['Signing officer'], email: 'frank.summers@yopmail.com', phone: '(604) 555-0199', userType: 'internal', access: 'admin', portalAccess: false },
   { id: 'P3', firstName: 'Gwen', lastName: 'Tanaka', name: 'Gwen Tanaka', title: 'Staff Accountant', roles: [], email: 'gwen.tanaka@yopmail.com', phone: '(604) 555-0197', userType: 'internal', access: 'user', portalAccess: false },
  ],
 },
 {
  id: 'CR006',
  entityName: 'Consolidated Shipping',
  legalEntityName: 'Consolidated Shipping & Logistics Corp.',
  entityType: 'Corporation',
  status: 'Invite Now',
  integration: 'connect',
  contactName: 'Test Toc',
  contactPerson: 'Thomas Chen',
  engagementPartner: 'Praveen D.',
  email: 'toc@yopmail.com',
  repository: 'Repository',
  assignedPartner: 'Cpt',
  assignedTeam: null,
  businessPhone: null,
  cellPhone: null,
  clientCountry: 'ca',
  industryType: 'Logistics',
  engagements: [
   { id: 'COM-CON-Dec312024', type: 'Compilation (COM)', periodEnd: 'Dec 31, 2024', status: 'In Progress', dateCreated: 'Jan 21, 2026 09:00 AM' },
  ],
  people: [
   { id: 'P1', firstName: 'Test', lastName: 'Toc', name: 'Test Toc', title: 'Logistics Controller', roles: ['Primary contact'], email: 'toc@yopmail.com', phone: '(905) 555-0161', userType: 'internal', access: 'admin', portalAccess: false },
   { id: 'P2', firstName: 'Thomas', lastName: 'Chen', name: 'Thomas Chen', title: 'Finance Manager', roles: ['Signing officer'], email: 'thomas.chen@yopmail.com', phone: '(905) 555-0162', userType: 'internal', access: 'user', portalAccess: false },
  ],
 },
 {
  id: 'CR007',
  entityName: 'uat 41 test',
  legalEntityName: 'UAT 41 Test Enterprises Inc.',
  entityType: 'Corporation',
  status: 'Accepted',
  integration: 'quickbooks',
  contactName: 'Uat Test',
  contactPerson: 'Uma Thakkar',
  engagementPartner: 'Norbert Klein',
  email: 'uat41test@yopmail.com',
  repository: 'Repository',
  assignedPartner: 'Cpt',
  assignedTeam: 'Norbert',
  businessPhone: null,
  cellPhone: '(123) 456-7876',
  clientCountry: 'ca',
  industryType: 'Technology',
  engagements: [
   { id: 'COM-UAT-Dec312024', type: 'Compilation (COM)', periodEnd: 'Dec 31, 2024', status: 'In Progress', dateCreated: 'Dec 15, 2024 01:00 PM' },
   { id: 'COM-UAT-Dec312023', type: 'Compilation (COM)', periodEnd: 'Dec 31, 2023', status: 'Archived', dateCreated: 'Dec 10, 2023 10:00 AM' },
  ],
  people: [
   { id: 'P1', firstName: 'Uat', lastName: 'Test', name: 'Uat Test', title: 'QA Manager', roles: ['Primary contact'], email: 'uat41test@yopmail.com', phone: '(647) 555-0171', userType: 'internal', access: 'admin', portalAccess: false },
   { id: 'P2', firstName: 'Uma', lastName: 'Thakkar', name: 'Uma Thakkar', title: 'Finance Lead', roles: ['Signing officer'], email: 'uma.thakkar@yopmail.com', phone: '(647) 555-0172', userType: 'internal', access: 'user', portalAccess: false },
   { id: 'P3', firstName: 'Neil', lastName: 'Fernandes', name: 'Neil Fernandes', title: 'Payroll Specialist', roles: [], email: 'neil.fernandes@yopmail.com', phone: '(647) 555-0173', userType: 'external', access: 'user', portalAccess: false },
  ],
 },
 {
  id: 'GG001',
  entityName: 'Giggle & Goods Inc',
  legalEntityName: 'Giggle & Goods Inc',
  entityType: 'Corporation',
  status: 'Accepted',
  integration: 'none',
  contactName: 'Falah Naeem',
  contactPerson: 'Falah Naeem',
  engagementPartner: 'R. Chandra',
  email: 'falah@gigglegoods.com',
  repository: 'Repository',
  assignedPartner: 'Cpt',
  assignedTeam: null,
  businessPhone: null,
  cellPhone: null,
  clientCountry: 'ca',
  industryType: 'Retail',
  engagements: [
   { id: 'COM-GIG-Apr302026', type: 'Compilation (COM)', periodEnd: 'Apr 30, 2026', status: 'In Progress', dateCreated: 'Jun 28, 2026 02:10 AM' },
   { id: 'COM-GIG-Feb282026', type: 'Compilation (COM)', periodEnd: 'Feb 28, 2026', status: 'In Progress', dateCreated: 'Jun 12, 2026 07:18 PM' },
   { id: 'COM-GIG-Jun302022', type: 'Compilation (COM)', periodEnd: 'Jun 30, 2022', status: 'In Progress', hasRF: true, dateCreated: 'Aug 13, 2025 02:18 PM' },
   { id: 'COM-GIG-Dec312020', type: 'Compilation (COM)', periodEnd: 'Dec 31, 2020', status: 'In Progress', dateCreated: 'Sep 16, 2025 12:21 PM' },
   { id: 'COM-GIG-Dec312024', type: 'Compilation (COM)', periodEnd: 'Dec 31, 2024', status: 'Archived', dateCreated: 'Mar 10, 2026 02:49 PM' },
   { id: 'COM-GIG-Jun302021', type: 'Compilation (COM)', periodEnd: 'Jun 30, 2021', status: 'Archived', dateCreated: 'Aug 12, 2025 10:12 AM' },
  ],
  people: [
   { id: 'P1', firstName: 'Falah', lastName: 'Naeem', name: 'Falah Naeem', title: 'Owner', roles: ['Primary contact', 'Signing officer'], email: 'falah@gigglegoods.com', phone: '(416) 555-0166', userType: 'internal', access: 'admin', portalAccess: false },
   { id: 'P2', firstName: 'Priya', lastName: 'Nair', name: 'Priya Nair', title: 'Operations Manager', roles: [], email: 'priya@gigglegoods.com', phone: '(416) 555-0167', userType: 'internal', access: 'user', portalAccess: false },
   { id: 'P3', firstName: 'Marcus', lastName: 'Dube', name: 'Marcus Dube', title: 'Bookkeeper', roles: [], email: 'marcus@gigglegoods.com', phone: '(416) 555-0168', userType: 'external', access: 'user', portalAccess: false },
  ],
 },
 {
  id: 'AP001',
  entityName: 'Ayasha Practice',
  legalEntityName: 'Ayasha Medical Practice Professional Corp.',
  entityType: 'Corporation',
  status: 'Accepted',
  integration: 'xero',
  contactName: 'Ayasha Patel',
  contactPerson: 'Ayasha Patel',
  engagementPartner: 'Praveen D.',
  email: 'ayasha@ayashapractice.com',
  repository: 'Repository',
  assignedPartner: 'Cpt',
  assignedTeam: 'Lisa T.',
  businessPhone: '(905) 555-0172',
  cellPhone: '(905) 555-0173',
  clientCountry: 'ca',
  industryType: 'Healthcare',
  engagements: [
   { id: 'AUD-AYP-Dec312025', type: 'Audit (AUD)', periodEnd: 'Dec 31, 2025', status: 'In Progress', dateCreated: 'Feb 01, 2026 10:00 AM' },
   { id: 'AUD-AYP-Dec312024', type: 'Audit (AUD)', periodEnd: 'Dec 31, 2024', status: 'Completed', dateCreated: 'Jan 28, 2025 09:00 AM' },
   { id: 'AUD-AYP-Dec312023', type: 'Audit (AUD)', periodEnd: 'Dec 31, 2023', status: 'Archived', dateCreated: 'Jan 25, 2024 08:00 AM' },
  ],
  people: [
   { id: 'P1', firstName: 'Ayasha', lastName: 'Patel', name: 'Ayasha Patel', title: 'Physician & Owner', roles: ['Primary contact', 'Signing officer'], email: 'ayasha@ayashapractice.com', phone: '(905) 555-0173', userType: 'internal', access: 'admin', portalAccess: false },
   { id: 'P2', firstName: 'Rohan', lastName: 'Desai', name: 'Rohan Desai', title: 'Practice Manager', roles: [], email: 'rohan@ayashapractice.com', phone: '(905) 555-0174', userType: 'internal', access: 'admin', portalAccess: false },
   { id: 'P3', firstName: 'Sandra', lastName: 'Kowalski', name: 'Sandra Kowalski', title: 'Billing Coordinator', roles: [], email: 'sandra@ayashapractice.com', phone: '(905) 555-0175', userType: 'internal', access: 'user', portalAccess: false },
   { id: 'P4', firstName: 'Ming', lastName: 'Wu', name: 'Ming Wu', title: 'Outsourced Accountant', roles: [], email: 'ming@ayashapractice.com', phone: '(905) 555-0176', userType: 'external', access: 'user', portalAccess: false },
  ],
 },
 {
  id: 'MC001',
  entityName: 'Moncayo Inc',
  legalEntityName: 'Moncayo Enterprises Inc.',
  entityType: 'Corporation',
  status: 'Accepted',
  integration: 'quickbooks',
  contactName: 'Marco Moncayo',
  contactPerson: 'Marco Moncayo',
  engagementPartner: 'R. Chandra',
  email: 'marco@moncayo.com',
  repository: 'Repository',
  assignedPartner: 'Cpt',
  assignedTeam: null,
  businessPhone: '(647) 555-0229',
  cellPhone: null,
  clientCountry: 'ca',
  industryType: 'Real Estate',
  engagements: [
   { id: 'COM-MON-Sep302025', type: 'Compilation (COM)', periodEnd: 'Sep 30, 2025', status: 'In Progress', dateCreated: 'Oct 15, 2025 11:00 AM' },
   { id: 'COM-MON-Sep302024', type: 'Compilation (COM)', periodEnd: 'Sep 30, 2024', status: 'In Progress', hasRF: true, dateCreated: 'Oct 12, 2024 10:00 AM' },
   { id: 'COM-MON-Sep302023', type: 'Compilation (COM)', periodEnd: 'Sep 30, 2023', status: 'Archived', dateCreated: 'Oct 10, 2023 09:00 AM' },
  ],
  people: [
   { id: 'P1', firstName: 'Marco', lastName: 'Moncayo', name: 'Marco Moncayo', title: 'President', roles: ['Primary contact', 'Signing officer'], email: 'marco@moncayo.com', phone: '(647) 555-0229', userType: 'internal', access: 'admin', portalAccess: false },
   { id: 'P2', firstName: 'Isabel', lastName: 'Reyes', name: 'Isabel Reyes', title: 'Property Manager', roles: [], email: 'isabel@moncayo.com', phone: '(647) 555-0230', userType: 'internal', access: 'user', portalAccess: false },
   { id: 'P3', firstName: 'Tyler', lastName: 'Brandt', name: 'Tyler Brandt', title: 'Accounts Receivable Clerk', roles: [], email: 'tyler@moncayo.com', phone: '(647) 555-0231', userType: 'internal', access: 'user', portalAccess: false },
  ],
 },
 {
  id: 'SL001',
  entityName: 'Shipping Line Inc.',
  legalEntityName: 'Shipping Line Inc.',
  dbaName: 'Shipping Line',
  nameOnDeliverables: 'both',
  entityType: 'Corporation',
  status: 'Accepted',
  integration: 'xero',
  contactName: 'Robert Morrison',
  contactPerson: 'Robert Morrison',
  engagementPartner: 'Praveen D.',
  email: 'robert.morrison@shippingline.com',
  repository: 'Repository',
  assignedPartner: 'Cpt',
  assignedTeam: 'Audit Team A',
  businessPhone: '(416) 555-0101',
  cellPhone: null,
  clientCountry: 'ca',
  groupName: 'Morrison Logistics Group',
  industryType: 'Logistics',
  engagements: [
   { id: 'AUD-SL-Mar312024', type: 'Audit (AUD)', periodEnd: 'Mar 31, 2024', status: 'In Progress', dateCreated: 'Jan 21, 2026 10:00 AM' },
   { id: 'COM-CON-Dec312024', type: 'Compilation (COM)', periodEnd: 'Dec 31, 2024', status: 'In Progress', dateCreated: 'Jan 21, 2026 09:00 AM' },
   { id: 'AUD-SL-Mar312023', type: 'Audit (AUD)', periodEnd: 'Mar 31, 2023', status: 'Completed', dateCreated: 'Apr 05, 2023 10:00 AM' },
  ],
  people: [
   { id: 'P1', firstName: 'Robert', lastName: 'Morrison', name: 'Robert Morrison', title: 'Chief Executive Officer', roles: ['Primary contact', 'Signing officer'], email: 'robert.morrison@shippingline.com', phone: '(416) 555-0101', userType: 'internal', access: 'admin', portalAccess: false },
   { id: 'P2', firstName: 'Elaine', lastName: 'Dufresne', name: 'Elaine Dufresne', title: 'Chief Financial Officer', roles: ['Signing officer'], email: 'elaine.dufresne@shippingline.com', phone: '(416) 555-0102', userType: 'internal', access: 'admin', portalAccess: false },
   { id: 'P3', firstName: 'Kwame', lastName: 'Mensah', name: 'Kwame Mensah', title: 'Fleet Accounting Supervisor', roles: [], email: 'kwame.mensah@shippingline.com', phone: '(416) 555-0103', userType: 'internal', access: 'user', portalAccess: false },
   { id: 'P4', firstName: 'Carla', lastName: 'Benedetti', name: 'Carla Benedetti', title: 'Tax Advisor', roles: [], email: 'carla.benedetti@shippingline.com', phone: '(416) 555-0104', userType: 'external', access: 'user', portalAccess: false },
  ],
 },
 {
  id: 'HF001',
  entityName: 'Harbor Freight Logistics',
  legalEntityName: 'Harbor Freight Logistics LLC',
  entityType: 'Corporation',
  status: 'Accepted',
  integration: 'xero',
  contactName: 'Dan Morrison',
  contactPerson: 'Dan Morrison',
  engagementPartner: 'Praveen D.',
  email: 'dan@harborfreight.com',
  repository: 'Repository',
  assignedPartner: 'Cpt',
  assignedTeam: null,
  businessPhone: '(310) 555-0188',
  cellPhone: null,
  clientCountry: 'us',
  groupName: 'Morrison Logistics Group',
  industryType: 'Logistics',
  engagements: [
   { id: 'AUD-US-Dec312024', type: 'Audit (AUD)', periodEnd: 'Dec 31, 2024', status: 'In Progress', dateCreated: 'Jan 20, 2025 08:00 AM' },
   { id: 'AUD-HF-Dec312023', type: 'Audit (AUD)', periodEnd: 'Dec 31, 2023', status: 'Completed', dateCreated: 'Jan 15, 2024 09:00 AM' },
  ],
  people: [
   { id: 'P1', firstName: 'Dan', lastName: 'Morrison', name: 'Dan Morrison', title: 'President', roles: ['Primary contact', 'Signing officer'], email: 'dan@harborfreight.com', phone: '(310) 555-0188', userType: 'internal', access: 'admin', portalAccess: false },
   { id: 'P2', firstName: 'Jennifer', lastName: 'Alvarez', name: 'Jennifer Alvarez', title: 'Controller', roles: ['Signing officer'], email: 'jennifer@harborfreight.com', phone: '(310) 555-0189', userType: 'internal', access: 'user', portalAccess: false },
   { id: 'P3', firstName: 'Brandon', lastName: 'Cole', name: 'Brandon Cole', title: 'Accounts Payable Specialist', roles: [], email: 'brandon@harborfreight.com', phone: '(310) 555-0190', userType: 'internal', access: 'user', portalAccess: false },
  ],
 },
 {
  id: 'QB001',
  entityName: 'QB 40.1',
  legalEntityName: 'QB 40.1 Holdings Corp.',
  entityType: 'Corporation',
  status: 'Accepted',
  integration: 'quickbooks',
  contactName: 'Quickbooks Admin',
  contactPerson: 'Quinn Bremer',
  engagementPartner: 'R. Chandra',
  email: 'qb@qb40.com',
  repository: 'Repository',
  assignedPartner: 'Cpt',
  assignedTeam: null,
  businessPhone: null,
  cellPhone: null,
  clientCountry: 'ca',
  industryType: 'Financial Services',
  engagements: [
   { id: 'COM-QB-Dec312025', type: 'Compilation (COM)', periodEnd: 'Dec 31, 2025', status: 'In Progress', hasRF: true, dateCreated: 'Jan 16, 2026 01:15 PM' },
   { id: 'COM-QB-Dec312024', type: 'Compilation (COM)', periodEnd: 'Dec 31, 2024', status: 'In Progress', dateCreated: 'Jan 13, 2026 01:36 AM' },
   { id: 'COM-QB-Jan142026', type: 'Compilation (COM)', periodEnd: 'Jan 14, 2026', status: 'New', dateCreated: 'Jan 13, 2026 04:36 AM' },
  ],
  people: [
   { id: 'P1', firstName: 'Quickbooks', lastName: 'Admin', name: 'Quickbooks Admin', title: 'Systems Administrator', roles: ['Primary contact'], email: 'qb@qb40.com', phone: '(604) 555-0181', userType: 'internal', access: 'admin', portalAccess: false },
   { id: 'P2', firstName: 'Quinn', lastName: 'Bremer', name: 'Quinn Bremer', title: 'Finance Manager', roles: ['Signing officer'], email: 'quinn.bremer@qb40.com', phone: '(604) 555-0182', userType: 'internal', access: 'user', portalAccess: false },
  ],
 },
 {
  id: 'TF001',
  entityName: 'Tofino Fisheries',
  legalEntityName: 'Tofino Fisheries & Seafood Co. Ltd.',
  entityType: 'Corporation',
  status: 'Invite Now',
  integration: 'none',
  contactName: 'Tom Fischer',
  contactPerson: 'Tom Fischer',
  engagementPartner: 'R. Chandra',
  email: 'tom@tofinofisheries.ca',
  repository: 'Repository',
  assignedPartner: 'Cpt',
  assignedTeam: null,
  businessPhone: '(250) 555-0144',
  cellPhone: '(250) 555-0145',
  clientCountry: 'ca',
  industryType: 'Agriculture',
  engagements: [
   { id: 'COM-TOF-Mar312025', type: 'Compilation (COM)', periodEnd: 'Mar 31, 2025', status: 'In Progress', dateCreated: 'Apr 20, 2025 09:00 AM' },
   { id: 'COM-TOF-Mar312024', type: 'Compilation (COM)', periodEnd: 'Mar 31, 2024', status: 'Archived', dateCreated: 'Apr 18, 2024 10:00 AM' },
  ],
  people: [
   { id: 'P1', firstName: 'Tom', lastName: 'Fischer', name: 'Tom Fischer', title: 'Owner & General Manager', roles: ['Primary contact', 'Signing officer'], email: 'tom@tofinofisheries.ca', phone: '(250) 555-0145', userType: 'internal', access: 'admin', portalAccess: false },
   { id: 'P2', firstName: 'Leah', lastName: 'Hartwell', name: 'Leah Hartwell', title: 'Office Manager', roles: [], email: 'leah@tofinofisheries.ca', phone: '(250) 555-0146', userType: 'internal', access: 'user', portalAccess: false },
   { id: 'P3', firstName: 'Wayne', lastName: 'Sutherland', name: 'Wayne Sutherland', title: 'Bookkeeper', roles: [], email: 'wayne@tofinofisheries.ca', phone: '(250) 555-0147', userType: 'external', access: 'user', portalAccess: false },
  ],
 },
 {
  id: 'RV001',
  entityName: 'Riviera Wellness',
  legalEntityName: 'Riviera Wellness Centers Inc.',
  entityType: 'Corporation',
  status: 'Accepted',
  integration: 'xero',
  contactName: 'Renata Vasquez',
  contactPerson: 'Renata Vasquez',
  engagementPartner: 'R. Chandra',
  email: 'renata@rivierawellness.com',
  repository: 'Repository',
  assignedPartner: 'Cpt',
  assignedTeam: 'Lisa T.',
  businessPhone: '(514) 555-0217',
  cellPhone: null,
  clientCountry: 'ca',
  industryType: 'Healthcare',
  engagements: [
   { id: 'AUD-RIV-Jun302025', type: 'Audit (AUD)', periodEnd: 'Jun 30, 2025', status: 'In Progress', dateCreated: 'Jul 10, 2025 11:00 AM' },
   { id: 'AUD-RIV-Jun302024', type: 'Audit (AUD)', periodEnd: 'Jun 30, 2024', status: 'Completed', dateCreated: 'Jul 08, 2024 10:00 AM' },
   { id: 'AUD-RIV-Jun302023', type: 'Audit (AUD)', periodEnd: 'Jun 30, 2023', status: 'Archived', dateCreated: 'Jul 05, 2023 09:00 AM' },
  ],
  people: [
   { id: 'P1', firstName: 'Renata', lastName: 'Vasquez', name: 'Renata Vasquez', title: 'Chief Executive Officer', roles: ['Primary contact', 'Signing officer'], email: 'renata@rivierawellness.com', phone: '(514) 555-0217', userType: 'internal', access: 'admin', portalAccess: false },
   { id: 'P2', firstName: 'Julien', lastName: 'Tremblay', name: 'Julien Tremblay', title: 'Finance Director', roles: [], email: 'julien@rivierawellness.com', phone: '(514) 555-0218', userType: 'internal', access: 'admin', portalAccess: false },
   { id: 'P3', firstName: 'Amelie', lastName: 'Roy', name: 'Amelie Roy', title: 'Payroll Coordinator', roles: [], email: 'amelie@rivierawellness.com', phone: '(514) 555-0219', userType: 'internal', access: 'user', portalAccess: false },
   { id: 'P4', firstName: 'Hassan', lastName: 'Karim', name: 'Hassan Karim', title: 'Tax Consultant', roles: [], email: 'hassan@rivierawellness.com', phone: '(514) 555-0220', userType: 'external', access: 'user', portalAccess: false },
  ],
 },
 {
  id: 'PT001',
  entityName: 'Pinnacle Tech',
  legalEntityName: 'Pinnacle Technology Solutions Corp.',
  entityType: 'Corporation',
  status: 'Accepted',
  integration: 'quickbooks',
  contactName: 'Peter Tang',
  contactPerson: 'Peter Tang',
  engagementPartner: 'Praveen D.',
  email: 'peter@pinnacletech.io',
  repository: 'Repository',
  assignedPartner: 'Cpt',
  assignedTeam: null,
  businessPhone: '(778) 555-0263',
  cellPhone: '(778) 555-0264',
  clientCountry: 'ca',
  industryType: 'Technology',
  engagements: [
   { id: 'AUD-PIN-Dec312025', type: 'Audit (AUD)', periodEnd: 'Dec 31, 2025', status: 'New', dateCreated: 'Jan 05, 2026 08:00 AM' },
   { id: 'AUD-PIN-Dec312024', type: 'Audit (AUD)', periodEnd: 'Dec 31, 2024', status: 'In Progress', dateCreated: 'Jan 03, 2025 09:00 AM' },
  ],
  people: [
   { id: 'P1', firstName: 'Peter', lastName: 'Tang', name: 'Peter Tang', title: 'Founder & CEO', roles: ['Primary contact', 'Signing officer'], email: 'peter@pinnacletech.io', phone: '(778) 555-0264', userType: 'internal', access: 'admin', portalAccess: false },
   { id: 'P2', firstName: 'Sofia', lastName: 'Lindqvist', name: 'Sofia Lindqvist', title: 'Head of Finance', roles: [], email: 'sofia@pinnacletech.io', phone: '(778) 555-0265', userType: 'internal', access: 'admin', portalAccess: false },
   { id: 'P3', firstName: 'Arjun', lastName: 'Mehta', name: 'Arjun Mehta', title: 'Accounting Associate', roles: [], email: 'arjun@pinnacletech.io', phone: '(778) 555-0266', userType: 'internal', access: 'user', portalAccess: false },
  ],
 },
 {
  id: 'NV001',
  entityName: 'NorthView Properties',
  legalEntityName: 'NorthView Properties & Development Ltd.',
  entityType: 'Corporation',
  status: 'Invite Now',
  integration: 'connect',
  contactName: 'Nancy Varga',
  contactPerson: 'Nancy Varga',
  engagementPartner: 'Ayesha Naaz',
  email: 'nancy@northviewprop.ca',
  repository: 'Repository',
  assignedPartner: 'Cpt',
  assignedTeam: null,
  businessPhone: '(613) 555-0309',
  cellPhone: null,
  clientCountry: 'ca',
  industryType: 'Real Estate',
  engagements: [
   { id: 'AUD-NVP-Dec312024', type: 'Audit (AUD)', periodEnd: 'Dec 31, 2024', status: 'In Progress', dateCreated: 'Feb 14, 2025 02:00 PM' },
  ],
  people: [
   { id: 'P1', firstName: 'Nancy', lastName: 'Varga', name: 'Nancy Varga', title: 'Property Controller', roles: ['Primary contact'], email: 'nancy@northviewprop.ca', phone: '(613) 555-0309', userType: 'internal', access: 'admin', portalAccess: false },
   { id: 'P2', firstName: 'Ethan', lastName: 'Caldwell', name: 'Ethan Caldwell', title: 'Managing Partner', roles: ['Signing officer'], email: 'ethan@northviewprop.ca', phone: '(613) 555-0310', userType: 'internal', access: 'admin', portalAccess: false },
  ],
 },
 {
  id: 'BK001',
  entityName: 'Borealis Kitchen',
  legalEntityName: 'Borealis Kitchen & Catering Inc.',
  entityType: 'Corporation',
  status: 'Accepted',
  integration: 'xero',
  contactName: 'Boris Kelman',
  contactPerson: 'Boris Kelman',
  engagementPartner: 'R. Chandra',
  email: 'boris@borealiskitchen.ca',
  repository: 'Repository',
  assignedPartner: 'Cpt',
  assignedTeam: null,
  businessPhone: '(780) 555-0341',
  cellPhone: '(780) 555-0342',
  clientCountry: 'ca',
  industryType: 'Food & Beverage',
  engagements: [
   { id: 'COM-BOR-Jun302025', type: 'Compilation (COM)', periodEnd: 'Jun 30, 2025', status: 'In Progress', dateCreated: 'Jul 20, 2025 10:30 AM' },
   { id: 'COM-BOR-Jun302024', type: 'Compilation (COM)', periodEnd: 'Jun 30, 2024', status: 'Completed', dateCreated: 'Jul 18, 2024 09:30 AM' },
  ],
  people: [
   { id: 'P1', firstName: 'Boris', lastName: 'Kelman', name: 'Boris Kelman', title: 'Owner', roles: ['Primary contact', 'Signing officer'], email: 'boris@borealiskitchen.ca', phone: '(780) 555-0342', userType: 'internal', access: 'admin', portalAccess: false },
   { id: 'P2', firstName: 'Camille', lastName: 'Fontaine', name: 'Camille Fontaine', title: 'Catering Operations Manager', roles: [], email: 'camille@borealiskitchen.ca', phone: '(780) 555-0343', userType: 'internal', access: 'user', portalAccess: false },
   { id: 'P3', firstName: 'Dev', lastName: 'Patel', name: 'Dev Patel', title: 'Bookkeeper', roles: [], email: 'dev@borealiskitchen.ca', phone: '(780) 555-0344', userType: 'external', access: 'user', portalAccess: false },
  ],
 },
 {
  id: 'EL001',
  entityName: 'Evergreen Labs',
  legalEntityName: 'Evergreen Laboratories Corp.',
  entityType: 'Corporation',
  status: 'Accepted',
  integration: 'xero',
  contactName: 'Elena Larson',
  contactPerson: 'Elena Larson',
  engagementPartner: 'Praveen D.',
  email: 'elena@evergreenlabs.com',
  repository: 'Repository',
  assignedPartner: 'Cpt',
  assignedTeam: 'Audit Team A',
  businessPhone: '(604) 555-0412',
  cellPhone: null,
  clientCountry: 'ca',
  industryType: 'Technology',
  engagements: [
   { id: 'AUD-EVG-Mar312026', type: 'Audit (AUD)', periodEnd: 'Mar 31, 2026', status: 'New', dateCreated: 'Apr 02, 2026 08:00 AM' },
   { id: 'AUD-EVG-Mar312025', type: 'Audit (AUD)', periodEnd: 'Mar 31, 2025', status: 'Completed', dateCreated: 'Apr 01, 2025 09:00 AM' },
   { id: 'AUD-EVG-Mar312024', type: 'Audit (AUD)', periodEnd: 'Mar 31, 2024', status: 'Archived', dateCreated: 'Mar 28, 2024 10:00 AM' },
  ],
  people: [
   { id: 'P1', firstName: 'Elena', lastName: 'Larson', name: 'Elena Larson', title: 'Chief Operating Officer', roles: ['Primary contact', 'Signing officer'], email: 'elena@evergreenlabs.com', phone: '(604) 555-0412', userType: 'internal', access: 'admin', portalAccess: false },
   { id: 'P2', firstName: 'Victor', lastName: 'Almeida', name: 'Victor Almeida', title: 'Finance Manager', roles: [], email: 'victor@evergreenlabs.com', phone: '(604) 555-0413', userType: 'internal', access: 'user', portalAccess: false },
   { id: 'P3', firstName: 'Hannah', lastName: 'Brooks', name: 'Hannah Brooks', title: 'Lab Operations Accountant', roles: [], email: 'hannah@evergreenlabs.com', phone: '(604) 555-0414', userType: 'internal', access: 'user', portalAccess: false },
  ],
 },
 {
  id: 'MH001',
  entityName: 'Maple Hill Farms',
  legalEntityName: 'Maple Hill Farms & Agriculture Co.',
  entityType: 'Corporation',
  status: 'Invite Now',
  integration: 'none',
  contactName: 'Margaret Hill',
  contactPerson: 'Margaret Hill',
  engagementPartner: 'Ayesha Naaz',
  email: 'margaret@maplehillfarms.ca',
  repository: 'Repository',
  assignedPartner: 'Cpt',
  assignedTeam: null,
  businessPhone: '(519) 555-0488',
  cellPhone: '(519) 555-0489',
  clientCountry: 'ca',
  industryType: 'Agriculture',
  engagements: [
   { id: 'COM-MHF-Dec312024', type: 'Compilation (COM)', periodEnd: 'Dec 31, 2024', status: 'In Progress', dateCreated: 'Jan 10, 2025 08:00 AM' },
  ],
  people: [
   { id: 'P1', firstName: 'Margaret', lastName: 'Hill', name: 'Margaret Hill', title: 'Owner', roles: ['Primary contact', 'Signing officer'], email: 'margaret@maplehillfarms.ca', phone: '(519) 555-0489', userType: 'internal', access: 'admin', portalAccess: false },
   { id: 'P2', firstName: 'George', lastName: 'Hill', name: 'George Hill', title: 'Farm Manager', roles: [], email: 'george@maplehillfarms.ca', phone: '(519) 555-0490', userType: 'internal', access: 'user', portalAccess: false },
  ],
 },

 // No assigned partner (Unassigned tab) and archived clients (Archived tab), as in prod
 {
  id: 'AC001',
  entityName: 'Azure Coast Dental',
  legalEntityName: 'Azure Coast Dental Clinic Inc.',
  entityType: 'Corporation',
  status: 'Invite Now',
  integration: 'none',
  contactName: 'Nadia Rahman',
  contactPerson: 'Nadia Rahman',
  engagementPartner: '',
  email: 'nadia@azurecoastdental.ca',
  repository: 'Repository',
  assignedPartner: '',
  assignedTeam: null,
  businessPhone: null,
  cellPhone: null,
  clientCountry: 'ca',
  industryType: 'Health Care',
  engagements: [
   { id: 'COM-ACD-Dec312024', type: 'Compilation (COM)', periodEnd: 'Dec 31, 2024', status: 'In Progress', dateCreated: 'Jan 20, 2025 09:00 AM' },
  ],
  people: [
   { id: 'P1', firstName: 'Nadia', lastName: 'Rahman', name: 'Nadia Rahman', title: 'Owner', roles: [], email: 'nadia@azurecoastdental.ca', phone: '', userType: 'internal', access: 'admin', portalAccess: false },
  ],
 },
 {
  id: 'KL001',
  entityName: 'Kestrel Lane Builders',
  legalEntityName: 'Kestrel Lane Builders Ltd.',
  entityType: 'Corporation',
  status: 'Accepted',
  integration: 'none',
  contactName: 'Owen Price',
  contactPerson: 'Owen Price',
  engagementPartner: '',
  email: 'owen@kestrellane.ca',
  repository: 'Repository',
  assignedPartner: '',
  assignedTeam: null,
  businessPhone: null,
  cellPhone: null,
  clientCountry: 'ca',
  industryType: 'Construction',
  engagements: [
   { id: 'COM-KLB-Dec312024', type: 'Compilation (COM)', periodEnd: 'Dec 31, 2024', status: 'In Progress', dateCreated: 'Jan 20, 2025 09:00 AM' },
  ],
  people: [
   { id: 'P1', firstName: 'Owen', lastName: 'Price', name: 'Owen Price', title: 'Owner', roles: [], email: 'owen@kestrellane.ca', phone: '', userType: 'internal', access: 'admin', portalAccess: false },
  ],
 },
 {
  id: 'SB001',
  entityName: 'Silverbirch Studios',
  legalEntityName: 'Silverbirch Studios Inc.',
  entityType: 'Corporation',
  status: 'Archived',
  integration: 'none',
  contactName: 'Mira Sato',
  contactPerson: 'Mira Sato',
  engagementPartner: 'Cpt',
  email: 'mira@silverbirch.ca',
  repository: 'Repository',
  assignedPartner: 'Cpt',
  assignedTeam: null,
  businessPhone: null,
  cellPhone: null,
  clientCountry: 'ca',
  industryType: 'Information',
  engagements: [
   { id: 'COM-SBS-Dec312024', type: 'Compilation (COM)', periodEnd: 'Dec 31, 2024', status: 'Archived', dateCreated: 'Jan 20, 2025 09:00 AM' },
  ],
  people: [
   { id: 'P1', firstName: 'Mira', lastName: 'Sato', name: 'Mira Sato', title: 'Owner', roles: [], email: 'mira@silverbirch.ca', phone: '', userType: 'internal', access: 'admin', portalAccess: false },
  ],
 },
 {
  id: 'HW001',
  entityName: 'Holloway & Sons',
  legalEntityName: 'Holloway & Sons Trading Ltd.',
  entityType: 'Corporation',
  status: 'Archived',
  integration: 'none',
  contactName: 'Peter Holloway',
  contactPerson: 'Peter Holloway',
  engagementPartner: '',
  email: 'peter@hollowaysons.ca',
  repository: 'Repository',
  assignedPartner: '',
  assignedTeam: null,
  businessPhone: null,
  cellPhone: null,
  clientCountry: 'ca',
  industryType: 'Retail Trade',
  engagements: [
   { id: 'COM-HWS-Dec312024', type: 'Compilation (COM)', periodEnd: 'Dec 31, 2024', status: 'Archived', dateCreated: 'Jan 20, 2025 09:00 AM' },
  ],
  people: [
   { id: 'P1', firstName: 'Peter', lastName: 'Holloway', name: 'Peter Holloway', title: 'Owner', roles: [], email: 'peter@hollowaysons.ca', phone: '', userType: 'internal', access: 'admin', portalAccess: false },
  ],
 },
];

export const CLIENT_GROUPS_KEY = 'cds_client_groups_v1';
export const CLIENTS_KEY = 'cds_clients_v2';

export const SEED_GROUPS: string[] = [
 'Morrison Logistics Group',
 'Northline Holdings',
 'Smith Family Group',
];

export function loadClientGroups(): string[] {
 try {
  const raw = localStorage.getItem(CLIENT_GROUPS_KEY);
  if (raw) return JSON.parse(raw);
 } catch {}
 return SEED_GROUPS;
}

export function saveClientGroups(groups: string[]): void {
 try { localStorage.setItem(CLIENT_GROUPS_KEY, JSON.stringify(groups)); } catch {}
}

export function loadClients(): Client[] {
 try {
  const raw = localStorage.getItem(CLIENTS_KEY);
  if (raw) {
   // A stored copy of a built-in client that has no team yet (saved before the built-ins had one) gets the built-in team; a stored team is never replaced
   return (JSON.parse(raw) as Client[]).map(c => {
    if (c.people && c.people.length > 0) return c;
    const seed = clientsData.find(s => s.id === c.id);
    return seed?.people ? { ...c, people: seed.people } : c;
   });
  }
 } catch {}
 return clientsData;
}

export function saveClients(list: Client[]): void {
 try { localStorage.setItem(CLIENTS_KEY, JSON.stringify(list)); } catch {}
}
