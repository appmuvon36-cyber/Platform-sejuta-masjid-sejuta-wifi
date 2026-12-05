# MASTER_PRD_v1.1.md

## Sejuta Masjid, Sejuta WiFi

**Product Requirements Document (PRD)**\
**Versi:** 1.1\
**Status:** Approved Product Baseline --- Engineering Specification\
**Tanggal:** 3 Desember 2026\
**Tagline:** Dari Umat, Untuk Umat.

------------------------------------------------------------------------

## 1. Document control

  -----------------------------------------------------------------------
  Item                                Value
  ----------------------------------- -----------------------------------
  Product                             Sejuta Masjid, Sejuta WiFi

  Document                            Master Product Requirements

  Version                             1.1

  Status                              Approved baseline

  Business model                      Hybrid

  Campaign target                     25 valid household interest forms
                                      per mosque campaign

  Mosque benefit                      Free WiFi for 12 months after
                                      verified activation

  Renewal                             ISP continuation and/or sponsor
                                      funding

  Expansion                           Gradual national rollout

  System authority                    Central platform / Super Admin

  ISP role                            Registered, approved, restricted
                                      service partner
  -----------------------------------------------------------------------

### 1.1 Purpose

Dokumen ini menetapkan kebutuhan produk end-to-end untuk membangun
platform Sejuta Masjid, Sejuta WiFi. Dokumen menjadi acuan Product,
Design, Engineering, QA, Security, Operations, Finance,
Legal/Compliance, ISP Partnership, dan Sponsor Partnership.

PRD ini menjadi baseline kebutuhan produk dan aturan bisnis. Implementasi
teknis wajib dibaca bersama dokumen repository berikut:

- `RBAC_PERMISSION_MATRIX_v1.1.md`
- `SYSTEM_ARCHITECTURE_v1.1.md`
- `DATABASE_SCHEMA_v1.1.md`
- `API_CONTRACTS_v1.1.md`
- `IMPLEMENTATION_ROADMAP_v1.1.md`
- `adr/` untuk keputusan teknis yang telah disetujui.

### 1.2 Normative language

-   **MUST / WAJIB:** persyaratan wajib untuk penerimaan produk.
-   **SHOULD / SEBAIKNYA:** rekomendasi kuat; penyimpangan harus
    memiliki alasan.
-   **MAY / OPSIONAL:** dapat diterapkan sesuai prioritas.
-   **TBD:** harus diputuskan sebelum production release.

### 1.3 Version policy

v1.1 menggantikan asumsi sebelumnya yang memberi ISP kewenangan
operasional luas. ISP tidak mengelola platform dan tidak memiliki akses
database. Perubahan prinsip bisnis, data governance, akses ISP, campaign
target, atau benefit masjid memerlukan revisi versi dan persetujuan
pemilik produk.

------------------------------------------------------------------------

## 2. Product vision and positioning

### 2.1 Vision

Menghubungkan masjid dan rumah tangga Indonesia melalui ekosistem
internet berbasis gotong royong yang transparan, aman, dan
berkelanjutan.

### 2.2 Mission

1.  Memfasilitasi masjid mengajukan program Free WiFi.
2.  Mengajak rumah tangga mendaftarkan minat pemasangan internet rumah
    sebagai partisipasi program.
3.  Mempertemukan permintaan masyarakat dengan ISP yang dipilih
    platform.
4.  Memastikan fasilitas internet masjid memiliki kontrak, pembiayaan,
    instalasi dan masa layanan yang jelas.
5.  Menyediakan sarana sponsorship, CSR, advertising dan pelaporan
    dampak sosial.
6.  Membangun distribusi layanan berbasis komunitas dengan tata kelola
    data yang bertanggung jawab.

### 2.3 Product positioning

**Centralized Community Internet & Social Impact Platform.**

Platform bukan platform donasi uang dan bukan ISP. Platform mengelola
program, kampanye, pendaftaran minat, pemilihan mitra, penugasan,
sponsor, iklan, finance, monitoring dan reporting. Layanan internet
disediakan oleh ISP yang memiliki kewenangan dan perizinan sesuai
aktivitasnya.

### 2.4 Core value proposition

-   **Masjid:** peluang memperoleh fasilitas Free WiFi selama 12 bulan
    setelah layanan aktif.
-   **Rumah tangga:** dapat menyatakan minat pemasangan internet dan
    menerima penawaran paket yang transparan.
-   **ISP:** memperoleh calon pelanggan dan penugasan pekerjaan yang
    memenuhi coverage serta kriteria.
-   **Sponsor/CSR:** dapat mendukung fasilitas masjid dengan pelaporan
    dampak yang terukur.
-   **Platform:** membangun ekosistem distribusi, pengelolaan kemitraan,
    iklan, sponsorship dan layanan.

### 2.5 Product principles

1.  Dari Umat, Untuk Umat.
2.  Transparansi: formulir minat bukan donasi uang dan bukan kontrak
    berlangganan.
3.  No false promise: target formulir tidak otomatis menjamin coverage
    atau aktivasi.
4.  Platform-centric: keputusan operasional utama dikendalikan platform.
5.  ISP restricted: akses ISP hanya untuk tugas yang ditugaskan.
6.  Privacy by design: data diproses sesuai tujuan, dasar pemrosesan,
    persetujuan bila diperlukan, dan kontrak.
7.  Evidence-based: aktivasi, komisi dan manfaat masjid harus memiliki
    bukti.
8.  Mobile-first: pengalaman utama dirancang untuk ponsel.
9.  Accessible and inclusive: bahasa mudah dipahami dan aksesibilitas
    diperhatikan.
10. Auditable: perubahan dan akses sensitif dapat ditelusuri.

------------------------------------------------------------------------

## 3. Scope and boundaries

### 3.1 In scope

-   Public website dan PWA.
-   Public mosque/campaign discovery.
-   Mosque registration, verification dan portal.
-   Household interest registration dan portal.
-   Campaign management engine dengan target default 25.
-   Consent and privacy management.
-   ISP registration, due diligence dan partner registry.
-   ISP coverage, package dan capacity records.
-   Central ISP selection, allocation dan restricted job execution.
-   Installation, activation dan evidence management.
-   Mosque WiFi service lifecycle 12 bulan.
-   Sponsor, CSR dan funding allocation.
-   Advertising and campaign placement management.
-   Finance, commission, invoice, settlement dan reconciliation.
-   Super Admin control plane.
-   Regional operations.
-   Notification, customer support dan complaint management.
-   Analytics, reporting, audit dan security.
-   API-first FastAPI backend, Supabase PostgreSQL dan private Storage.

### 3.2 Out of scope for initial MVP

-   Platform membangun atau mengoperasikan jaringan telekomunikasi
    sendiri.
-   Platform menjual paket internet sebagai ISP atas nama sendiri tanpa
    legal authorization.
-   Automatic nationwide ISP API integration sebelum ketersediaan API
    diverifikasi.
-   Marketplace terbuka tempat ISP bebas mengambil seluruh leads.
-   ISP mengakses database global atau menentukan pembagian leads.
-   Pengumpulan donasi uang publik sebagai mekanisme inti kampanye.
-   Social network atau fitur komunitas non-esensial.
-   Advanced AI scoring atau automated decisioning.
-   Ad targeting berdasarkan data pribadi calon pelanggan.
-   Automated payment collection dari pelanggan rumah tangga jika
    kontrak ISP mensyaratkan pembayaran langsung ke ISP.

### 3.3 Product boundaries

Platform mengelola proses program dan data yang diperlukan untuk tujuan
program. ISP dapat menjadi pengendali data tersendiri untuk kontrak
pelanggan dan layanan internetnya, atau prosesor untuk aktivitas
tertentu sesuai fakta dan perjanjian. Status pengendali/prosesor wajib
ditetapkan secara legal per alur data. Platform tidak boleh mengklaim
memiliki hak bebas atas seluruh data pribadi.

------------------------------------------------------------------------

## 4. Success metrics and KPIs

### 4.1 North-star outcome

**Jumlah masjid dengan layanan Free WiFi yang telah diverifikasi aktif
dan didanai secara sah.**

Jumlah formulir minat adalah indikator funnel, bukan north-star outcome.

### 4.2 Funnel metrics

-   Campaign page views.
-   Interest form starts.
-   Form submission rate.
-   Phone verification rate.
-   Valid unique household interest count.
-   Campaign target attainment.
-   ISP coverage eligible rate.
-   Customer confirmation rate.
-   Installation completion rate.
-   Active household subscription count.
-   Mosque WiFi activation rate.

### 4.3 Business metrics

-   Cost per valid interest form.
-   Cost per activated household.
-   Commission revenue per activation.
-   Sponsorship revenue per campaign.
-   Mosque WiFi cost per 12-month service period.
-   Contribution margin per campaign after direct service subsidy and
    operating cost.
-   ISP SLA compliance.
-   Sponsor renewal rate.
-   Household retention/churn where lawful data is available.
-   Campaign-to-activation cycle time.

### 4.4 Initial hypotheses (not guaranteed targets)

  Metric                                          Initial hypothesis
  ---------------------------------------- -------------------------
  Valid interest target                              25 per campaign
  Interest-to-activation conversion          40% planning assumption
  Initial pilot                                           10 mosques
  Initial interest volume                                  250 forms
  Initial activated household hypothesis                         100
  Mosque service period                                    12 months
  Campaign target attainment                   25 valid unique forms

All conversion, CAC, commission and cost assumptions must be validated
using real ISP offers and pilot evidence. Do not present assumptions as
achieved results.

------------------------------------------------------------------------

## 5. User roles and permissions

### 5.1 Role catalogue

  -----------------------------------------------------------------------
  Role                                Primary responsibility
  ----------------------------------- -----------------------------------
  Public Visitor                      Browse public information and
                                      campaigns

  Household Applicant                 Submit and manage own interest

  Household Customer                  Track consented ISP follow-up and
                                      service status

  Mosque Admin                        Manage own mosque profile and
                                      applications

  Mosque Staff                        Limited view of own
                                      mosque/campaign/service

  Regional Coordinator                Support assigned region and
                                      assigned mosque workflow

  ISP Admin                           Manage ISP application, company
                                      details and assigned jobs

  ISP Operator                        Execute assigned
                                      coverage/install/support tasks

  Sponsor Admin                       Manage own sponsor profile and
                                      approved reports

  Advertiser                          Submit advertising requests and
                                      view own campaign reports

  Support Agent                       Handle assigned support tickets

  Finance Operator                    Manage finance workflows with
                                      approval separation

  Compliance Operator                 Review privacy, partner due
                                      diligence and audit

  Super Admin                         Central platform control

  Security Admin                      Manage security controls and
                                      privileged access, separated from
                                      routine operations where feasible
  -----------------------------------------------------------------------

### 5.2 Authorization model

Authorization MUST combine: - authenticated identity; - account
status; - organization membership; - role and permission; - resource
ownership; - region scope; - assignment scope; - field-level access; -
purpose and consent restrictions; - record lifecycle state.

A client-supplied `role`, `organization_id`, `isp_id` or resource ID is
never trusted without server-side verification.

### 5.3 Super Admin authority

Super Admin can: - approve/reject/suspend mosques, ISP partners,
sponsors and advertisers; - create, edit, approve, publish, pause and
close campaigns; - configure campaign target subject to policy; - review
and manage household interest records for legitimate program purposes; -
select ISP for mosque and household jobs; - create, change, pause,
revoke and reassign ISP assignments; - configure packages and verified
commercial terms; - manage sponsorship, CSR, ad placements and
advertising approval; - manage commission rules and finance approvals
according to segregation of duties; - monitor all service lifecycles and
SLA; - manage regional operations; - access aggregate analytics; -
review audit and privacy requests; - configure platform-wide settings.

Sensitive operations such as bulk PII export, data disclosure, payout
bank changes, ledger adjustment, role elevation and deletion of
regulated records SHOULD require step-up authentication and dual
approval.

### 5.4 ISP restrictions

ISP MUST NOT: - access the full customer database; - enumerate
unassigned leads; - access other ISP assignments; - create or publish
mosque campaigns; - choose itself for a campaign; - change campaign
targets or public progress; - control platform advertising or
sponsorship; - change platform commission rules; - alter or delete
audit/financial history; - access Supabase database directly; - export
all lead data by default.

ISP MAY: - register and submit company documents; - submit coverage,
package, price, capacity and SLA information; - view its verification
status; - view assigned jobs and only minimum required fields; - submit
coverage checks, appointment proposals, installation evidence and job
status; - respond to tickets related to its assignments; - view its own
contract and settlement statements.

### 5.5 Mosque permissions

Mosque users can: - register and submit mosque information; - upload
verification documents; - view own verification status; - submit a Free
WiFi request; - view own campaign progress and aggregate interest
count; - view service status, duration and renewal status; - submit
support tickets.

Mosque users MUST NOT see household names, phone numbers, exact
addresses or ISP lead details unless a separate lawful, necessary and
approved purpose exists.

### 5.6 Household permissions

Household users can: - submit interest form; - view own submission and
status; - correct allowed information; - manage relevant consent; -
withdraw interest; - view package offer and ISP identity when
presented; - accept or reject an ISP offer; - raise support/privacy
requests.

------------------------------------------------------------------------

## 6. Core product modules and functional requirements

Priority labels: **P0** release blocker, **P1** required for initial
operational release, **P2** later enhancement.

### 6.1 Public Discovery Portal

**Goal:** allow users to understand the program and discover legitimate
campaigns.

  -----------------------------------------------------------------------
  ID                      Requirement             Priority
  ----------------------- ----------------------- -----------------------
  PUB-001                 Homepage explains       P0
                          program, benefits and   
                          non-donation nature     

  PUB-002                 Public campaign listing P0
                          supports search and     
                          filters                 

  PUB-003                 Campaign detail shows   P0
                          mosque profile, region, 
                          target and valid        
                          progress                

  PUB-004                 UI distinguishes        P0
                          interest target from    
                          customer activation     

  PUB-005                 Public pages expose no  P0
                          household PII           

  PUB-006                 Public campaign page    P0
                          shows clear             
                          participation terms and 
                          privacy notice          

  PUB-007                 Public pages support    P0
                          mobile responsive       
                          layout                  

  PUB-008                 Public map shows only   P1
                          approved                
                          mosque/campaign         
                          locations at safe       
                          precision               

  PUB-009                 Public FAQ and program  P1
                          explanation             

  PUB-010                 Public                  P1
                          sponsor/advertiser      
                          disclosure              
  -----------------------------------------------------------------------

Acceptance: - A visitor can locate a campaign without login. - Progress
count is server-derived from eligible unique forms. - A target-reached
campaign does not display "WiFi active" until verified. - No exact
household address or identity is exposed.

### 6.2 Mosque Management Portal

**Goal:** onboard verified mosques and manage their program request.

  -----------------------------------------------------------------------
  ID                      Requirement             Priority
  ----------------------- ----------------------- -----------------------
  MOS-001                 Mosque representative   P0
                          can register account    

  MOS-002                 Mosque can submit       P0
                          profile and             
                          administrative area     

  MOS-003                 Mosque can upload       P0
                          required verification   
                          evidence securely       

  MOS-004                 Admin can review,       P0
                          approve, reject or      
                          request correction      

  MOS-005                 Mosque can submit Free  P0
                          WiFi request            

  MOS-006                 Admin controls campaign P0
                          approval and            
                          publication             

  MOS-007                 Mosque sees campaign    P0
                          progress without        
                          household PII           

  MOS-008                 Mosque sees assigned    P1
                          service provider when   
                          appropriate             

  MOS-009                 Mosque sees             P1
                          installation,           
                          activation, end date    
                          and renewal status      

  MOS-010                 Mosque can raise        P1
                          support ticket          
  -----------------------------------------------------------------------

Acceptance: - Unverified mosque cannot publish its own campaign. -
Mosque can only access its own organization records. - Mosque staff
access is role-scoped. - Documents are private and served using
short-lived signed URLs.

### 6.3 Campaign Management Engine

**Goal:** manage the 25-interest campaign lifecycle centrally.

  -----------------------------------------------------------------------------
  ID                      Requirement                   Priority
  ----------------------- ----------------------------- -----------------------
  CMP-001                 Default campaign target is 25 P0
                          valid unique household        
                          interest forms                

  CMP-002                 Super Admin can create and    P0
                          edit campaign                 

  CMP-003                 Campaign requires approved    P0
                          mosque                        

  CMP-004                 Campaign requires admin       P0
                          approval before publication   

  CMP-005                 Campaign lifecycle is         P0
                          state-machine controlled      

  CMP-006                 Campaign progress derives     P0
                          from eligible unique interest 
                          records                       

  CMP-007                 Duplicate/invalid/withdrawn   P0
                          records do not count          

  CMP-008                 Campaign target reached event P0
                          is idempotent                 

  CMP-009                 Campaign can have deadline    P1
                          and controlled extension      

  CMP-010                 Admin can pause, cancel or    P1
                          close with reason             

  CMP-011                 Campaign history and state    P0
                          transitions are auditable     

  CMP-012                 Campaign can be associated    P1
                          with sponsor allocation       
  -----------------------------------------------------------------------------

Campaign statuses:
`DRAFT → UNDER_REVIEW → APPROVED → PUBLISHED → COLLECTING → TARGET_REACHED → ISP_VALIDATION → CUSTOMER_CONFIRMATION → INSTALLATION → ACTIVATION_PENDING → ACTIVE → RENEWAL_REVIEW → RENEWED/EXPIRED`

Alternative states: `CHANGES_REQUIRED`, `PAUSED`, `CANCELLED`,
`REJECTED`, `NEEDS_REALLOCATION`.

Business rules: - Target 25 counts valid unique household interest
records, not raw form submissions. - The platform may display a raw
submitted count separately only if clearly labeled and not confused with
valid progress. - Reaching target does not guarantee service. - Campaign
target may be changed only by authorized Super Admin; change is audited
and publicly disclosed if it affects a live campaign. - A campaign
cannot enter `ACTIVE` until mosque service activation evidence is
verified.

### 6.4 Household Interest Portal

**Goal:** let households express interest with transparent terms and
minimal data collection.

  ----------------------------------------------------------------------------
  ID                      Requirement                  Priority
  ----------------------- ---------------------------- -----------------------
  HOU-001                 User can open interest form  P0
                          from campaign page           

  HOU-002                 Form collects minimum        P0
                          necessary contact and        
                          installation area data       

  HOU-003                 Phone verification is        P0
                          required before a form       
                          counts as valid              

  HOU-004                 User sees that this is an    P0
                          interest form, not a         
                          purchase or donation         

  HOU-005                 User sees price/ISP offer    P0
                          before entering a            
                          subscription agreement       

  HOU-006                 Separate consent/purpose     P0
                          records are stored           

  HOU-007                 Duplicate household          P0
                          submissions are detected     

  HOU-008                 User can view own form       P1
                          status                       

  HOU-009                 User can correct permitted   P1
                          data                         

  HOU-010                 User can withdraw interest   P0
                          and relevant consent         

  HOU-011                 User can request             P1
                          access/correction/deletion   
                          as applicable                

  HOU-012                 User receives confirmation   P1
                          notification                 
  ----------------------------------------------------------------------------

Minimum form fields: - full name; - verified phone number; - province,
city/regency, district, village; - address details required for
coverage/install; - optional location pin if necessary; - campaign
reference; - package preference if available; - ISP preference if
available; - required privacy notice acknowledgement; - explicit
permission for assigned ISP contact/data disclosure where applicable; -
separate optional marketing consent.

Do not require KTP, family card, religion, ethnicity or unrelated
sensitive information at interest stage.

### 6.5 Consent and Privacy Center

  ------------------------------------------------------------------------
  ID                      Requirement              Priority
  ----------------------- ------------------------ -----------------------
  PRI-001                 Versioned privacy notice P0

  PRI-002                 Purpose-specific consent P0
                          capture                  

  PRI-003                 Separate consent for ISP P0
                          disclosure where consent 
                          is the applicable legal  
                          basis                    

  PRI-004                 Marketing consent is     P0
                          optional and separate    

  PRI-005                 Consent withdrawal is    P0
                          supported                

  PRI-006                 Data access grant is     P0
                          purpose-, field-,        
                          resource- and time-bound 

  PRI-007                 All PII access by        P0
                          privileged users is      
                          auditable                

  PRI-008                 Data subject request     P1
                          workflow                 

  PRI-009                 Retention and            P1
                          deletion/anonymization   
                          jobs                     

  PRI-010                 Export and bulk          P0
                          disclosure requires      
                          elevated approval        
  ------------------------------------------------------------------------

Legal/compliance must determine applicable lawful basis per processing
purpose. Consent must not be used as a blanket substitute for all legal
bases.

### 6.6 ISP Partner Registry

**Goal:** register, verify and manage service-provider partners under
platform authority.

  ------------------------------------------------------------------------
  ID                      Requirement              Priority
  ----------------------- ------------------------ -----------------------
  ISP-001                 ISP can submit company   P0
                          registration             

  ISP-002                 ISP can submit           P0
                          legal/compliance         
                          documents                

  ISP-003                 ISP can submit service   P0
                          coverage information     

  ISP-004                 ISP can submit package,  P0
                          price and installation   
                          information              

  ISP-005                 Super Admin can review   P0
                          and                      
                          approve/reject/suspend   

  ISP-006                 Only approved active ISP P0
                          can receive assignments  

  ISP-007                 Platform maintains       P0
                          contract, SLA and data   
                          processing terms         

  ISP-008                 ISP cannot self-assign   P0
                          campaign or leads        

  ISP-009                 Platform can pause or    P0
                          terminate ISP access     

  ISP-010                 Partner performance and  P1
                          SLA history are tracked  
  ------------------------------------------------------------------------

ISP onboarding must verify relevant legal authority and service
capability for its actual role. Submitted coverage is indicative until
validated at address level.

### 6.7 ISP Allocation & Restricted Job Portal

**Goal:** let Super Admin choose ISP and let ISP execute only assigned
work.

  -----------------------------------------------------------------------
  ID                      Requirement             Priority
  ----------------------- ----------------------- -----------------------
  AL-001                  Admin can view eligible P0
                          ISP candidates by       
                          coverage and capacity   

  AL-002                  Admin can select ISP    P0
                          for mosque service      

  AL-003                  Admin can assign        P0
                          household leads to one  
                          or more ISP partners    

  AL-004                  Single ISP assignment   P0
                          is default              

  AL-005                  Multi-ISP assignment is P1
                          supported under         
                          controlled policy       

  AL-006                  Assignment records      P0
                          purpose, fields, due    
                          date and scope          

  AL-007                  ISP sees assigned jobs  P0
                          only                    

  AL-008                  ISP cannot search or    P0
                          enumerate global leads  

  AL-009                  ISP can submit coverage P0
                          result and job events   

  AL-010                  Platform can            P0
                          revoke/reassign         
                          assignment              

  AL-011                  Access expires or is    P0
                          revoked when assignment 
                          closes                  

  AL-012                  All data access and job P0
                          events are audited      

  AL-013                  Bulk export is disabled P0
                          by default              
  -----------------------------------------------------------------------

Allocation factors: - address-level coverage; - available capacity; -
price and package suitability; - installation capability; - SLA and
historical performance; - mosque service sponsorship/benefit terms; -
commercial agreement; - regional policy and conflict-of-interest
controls.

The platform must retain the reason and actor for each assignment
decision.

### 6.8 Installation and Service Management

  -----------------------------------------------------------------------
  ID                      Requirement             Priority
  ----------------------- ----------------------- -----------------------
  SVC-001                 ISP can propose         P0
                          installation schedule   
                          for assigned job        

  SVC-002                 Household can confirm   P0
                          schedule where          
                          applicable              

  SVC-003                 ISP can submit          P0
                          installation evidence   

  SVC-004                 Platform reviewer can   P0
                          accept/reject evidence  

  SVC-005                 Home subscription       P1
                          activation is tracked   
                          where authorized        

  SVC-006                 Mosque service          P0
                          activation requires     
                          verified evidence       

  SVC-007                 12-month service period P0
                          starts from verified    
                          activation              

  SVC-008                 Service end date and    P0
                          renewal reminders are   
                          tracked                 

  SVC-009                 Outage and support      P1
                          history are tracked     

  SVC-010                 Service can be          P1
                          suspended/expired with  
                          reason                  
  -----------------------------------------------------------------------

Activation evidence may include job completion confirmation, service
reference, installation date, package snapshot, authorized technical
evidence and customer confirmation. Avoid collecting unnecessary photos
of people or private interiors.

### 6.9 Sponsor & CSR Management

  -----------------------------------------------------------------------
  ID                      Requirement             Priority
  ----------------------- ----------------------- -----------------------
  SPN-001                 Sponsor can apply or be P1
                          created by admin        

  SPN-002                 Sponsor due diligence   P1
                          and approval            

  SPN-003                 Admin creates           P1
                          sponsorship agreement   

  SPN-004                 Admin allocates funding P1
                          to campaigns/services   

  SPN-005                 Allocation cannot       P0
                          exceed funded/available 
                          balance                 

  SPN-006                 Restricted funds cannot P0
                          be redirected silently  

  SPN-007                 Sponsor sees own        P1
                          agreement and approved  
                          aggregate impact report 

  SPN-008                 Funding, disbursement   P0
                          and use are auditable   

  SPN-009                 Renewal pipeline is     P1
                          supported               
  -----------------------------------------------------------------------

### 6.10 Advertising & Marketing Center

  -----------------------------------------------------------------------
  ID                      Requirement             Priority
  ----------------------- ----------------------- -----------------------
  ADS-001                 Admin can create        P1
                          advertiser record       

  ADS-002                 Advertiser verification P1
                          and approval            

  ADS-003                 Admin can create ad     P1
                          campaign and creative   

  ADS-004                 Placement, region,      P1
                          schedule and frequency  
                          cap are configurable    

  ADS-005                 Sponsored content is    P0
                          clearly labeled         

  ADS-006                 Creative moderation and P0
                          prohibited category     
                          policy                  

  ADS-007                 Impressions, clicks and P1
                          CTR are reported        

  ADS-008                 Fraud/bot filtering is  P1
                          applied                 

  ADS-009                 Ad targeting does not   P0
                          use identifiable        
                          household interest data 

  ADS-010                 Billing and advertiser  P1
                          reports are available   
  -----------------------------------------------------------------------

Initial placements: - homepage banner; - campaign detail contextual
placement; - program information page; - regional contextual
placement; - sponsor recognition area.

Advertising must not imply that a commercial advertiser endorses a
religious belief or that a user's religion is inferred. Targeting should
be contextual or based on sufficiently aggregated region data.

### 6.11 Finance & Commission

  -----------------------------------------------------------------------
  ID                      Requirement             Priority
  ----------------------- ----------------------- -----------------------
  FIN-001                 Commission rules are    P0
                          contract-based and      
                          versioned               

  FIN-002                 Commission is eligible  P0
                          only after verified     
                          activation              

  FIN-003                 Commission events are   P0
                          idempotent              

  FIN-004                 Invoice and settlement  P1
                          records are maintained  

  FIN-005                 Financial ledger is     P0
                          append-only             

  FIN-006                 Corrections use         P0
                          reversal/adjustment     
                          entries                 

  FIN-007                 Settlement requires     P0
                          approval separation     

  FIN-008                 Sponsor funding and     P0
                          allocation are          
                          reconciled              

  FIN-009                 Finance dashboard shows P1
                          revenue, cost and       
                          contribution margin     

  FIN-010                 Audit records support   P0
                          every financial         
                          adjustment              
  -----------------------------------------------------------------------

### 6.12 Super Admin Control Plane

  -----------------------------------------------------------------------
  ID                      Requirement             Priority
  ----------------------- ----------------------- -----------------------
  ADM-001                 Central overview        P0
                          dashboard               

  ADM-002                 Mosque verification and P0
                          management              

  ADM-003                 Campaign approval and   P0
                          lifecycle management    

  ADM-004                 Household interest and  P0
                          consent oversight       

  ADM-005                 ISP registration,       P0
                          approval and suspension 

  ADM-006                 ISP allocation and      P0
                          reassignment            

  ADM-007                 Sponsor and CSR         P1
                          management              

  ADM-008                 Advertising and         P1
                          marketing management    

  ADM-009                 Finance and commission  P0
                          oversight               

  ADM-010                 Mosque WiFi service     P0
                          lifecycle               

  ADM-011                 Regional operations     P1
                          management              

  ADM-012                 Privacy requests and    P0
                          data access logs        

  ADM-013                 Audit log search        P0

  ADM-014                 Role and permission     P0
                          management              

  ADM-015                 System settings and     P1
                          feature flags           

  ADM-016                 Sensitive actions       P0
                          require step-up and/or  
                          dual approval           
  -----------------------------------------------------------------------

Super Admin UI must support search, filters, pagination, bulk actions
with confirmation, export governance, audit history and reason capture.
A Super Admin role does not remove privacy, contractual or legal
constraints.

### 6.13 Regional Operations

-   Assign regions to coordinators.
-   Assign mosque onboarding tasks.
-   View regional campaign funnel.
-   View aggregate demand and ISP coverage readiness.
-   Escalate partner issues.
-   Cannot access unrelated regions or global PII unless separately
    authorized.

### 6.14 Notification and Support

Notification channels: - in-app; - email; - WhatsApp provider, subject
to consent and provider rules.

Notification events: - mosque application received/approved/rejected; -
campaign published; - interest form received; - campaign target
reached; - ISP validation started; - package offer available; -
installation schedule; - service activation; - renewal 90/60/30 days; -
outage or support ticket update; - privacy request status.

Notifications must avoid exposing full address, sensitive data or
authentication codes in insecure channels.

### 6.15 Analytics and Reporting

Dashboards: - national program overview; - campaign funnel; - regional
performance; - ISP SLA and job aging; - mosque service
active/renewal/expired; - sponsor impact; - advertising performance; -
finance and unit economics; - privacy and security operations.

Analytics should use aggregate or de-identified data. Suppress small
groups where reports could identify individuals.

------------------------------------------------------------------------

## 7. Critical end-to-end workflows

### 7.1 Mosque onboarding

1.  Representative creates account.
2.  Submits mosque details and documents.
3.  Platform validates required fields.
4.  Admin/compliance reviews.
5.  Mosque is approved, rejected or asked to correct.
6.  Approved mosque may request campaign.
7.  Every decision is logged.

### 7.2 Campaign publication

1.  Admin creates campaign for verified mosque.
2.  Sets target (default 25), deadline, copy and approved media.
3.  Confirms funding/ISP feasibility disclosure wording.
4.  Reviews privacy and campaign terms.
5.  Approves and publishes.
6.  Public page displays campaign and valid progress.

### 7.3 Household interest submission

1.  User selects campaign.
2.  Reads participation terms and privacy notice.
3.  Submits minimum data.
4.  Verifies phone.
5.  Gives required purpose-specific acknowledgement/consent.
6.  Backend deduplicates and validates.
7.  Valid record increments campaign count transactionally.
8.  User receives confirmation.
9.  User can later withdraw or correct permitted data.

### 7.4 Target reached and ISP allocation

1.  Server detects 25 valid unique forms.
2.  Campaign transitions to `TARGET_REACHED`.
3.  Admin reviews region, leads and coverage readiness.
4.  Platform identifies eligible approved ISP partners.
5.  Admin selects one ISP or approved multi-ISP arrangement.
6.  Assignment includes purpose, data fields, expiry and SLA.
7.  Only authorized ISP operators can access assigned jobs.
8.  ISP checks address coverage and reports outcomes.
9.  Platform can reassign ineligible/unserved leads.

### 7.5 Customer offer and subscription

1.  ISP provides verified package/price/installation offer through
    platform workflow.
2.  Platform presents the offer with ISP identity, price, terms and
    relevant disclosures.
3.  Household explicitly accepts or declines.
4.  If accepted, ISP contract is formed between the appropriate parties.
5.  Payment is made through the agreed channel.
6.  Installation is scheduled.
7.  Subscription activation is verified.

An interest form alone must never be treated as acceptance of a paid
subscription.

### 7.6 Mosque Free WiFi

1.  Platform confirms ISP service offer and 12-month funding/contract.
2.  Mosque service assignment is created.
3.  ISP schedules and installs service.
4.  ISP submits evidence and service details.
5.  Platform validates.
6.  Service becomes active.
7.  Start/end dates are recorded.
8.  Renewal workflow begins before expiry.

### 7.7 Sponsorship and renewal

1.  Sponsor is verified.
2.  Agreement defines amount, duration, scope and restrictions.
3.  Funding is confirmed.
4.  Allocation is recorded.
5.  Service cost is reconciled.
6.  Sponsor receives approved aggregate impact report.
7.  Renewal is initiated before service expiry.

### 7.8 Advertising workflow

1.  Advertiser is verified.
2.  Admin creates campaign and selects placement.
3.  Creative is reviewed against policy.
4.  Budget and schedule are approved.
5.  Ad is served with sponsored label.
6.  Aggregate performance is reported.
7.  Billing and settlement are reconciled.

------------------------------------------------------------------------

## 8. Business rules

  -----------------------------------------------------------------------
  ID                                  Rule
  ----------------------------------- -----------------------------------
  BR-001                              Default target is 25 valid unique
                                      household interest forms per
                                      campaign

  BR-002                              Interest registration is free

  BR-003                              Interest registration does not
                                      create a purchase obligation

  BR-004                              A valid form must meet verification
                                      and deduplication rules

  BR-005                              A household counts at most once per
                                      campaign under the approved
                                      household identity policy

  BR-006                              Target reached is not customer
                                      activation

  BR-007                              Only approved ISP partners can
                                      receive assignments

  BR-008                              Only platform-authorized actors can
                                      create/change ISP assignments

  BR-009                              ISP can only access assigned
                                      resources and minimum fields

  BR-010                              ISP has no direct database access

  BR-011                              Data sharing must have a documented
                                      purpose and lawful basis; consent
                                      where applicable

  BR-012                              Household sees package price and
                                      terms before subscription
                                      acceptance

  BR-013                              Mosque Free WiFi commitment is 12
                                      months from verified activation

  BR-014                              No activation without installation
                                      evidence and platform verification

  BR-015                              Commission only becomes eligible
                                      after verified qualifying
                                      activation

  BR-016                              Sponsor allocation cannot exceed
                                      available funded amount

  BR-017                              Financial records are corrected by
                                      reversal, not destructive edits

  BR-018                              Ads must be labeled and comply with
                                      advertising policy

  BR-019                              Personal lead data is not an
                                      advertising audience asset

  BR-020                              Sensitive actions are logged and
                                      may require dual approval
  -----------------------------------------------------------------------

------------------------------------------------------------------------

## 9. Data requirements and data ownership

### 9.1 Data domains

-   Identity and organization.
-   Mosque and documents.
-   Campaign and public content.
-   Household and interest.
-   Consent and privacy.
-   ISP registry, coverage, packages and contracts.
-   Assignments, jobs and evidence.
-   Mosque WiFi services.
-   Sponsors and allocations.
-   Advertisers and ads.
-   Finance and ledger.
-   Support.
-   Audit and integration events.
-   Aggregate analytics.

### 9.2 Data access policy

The platform centrally governs program data, but access must be
purpose-bound: - Super Admin: operational access according to role,
purpose and audit. - Mosque: own profile, campaign and service status;
no household PII by default. - ISP: assigned leads/jobs and required
fields only. - Sponsor: own agreements and aggregate impact. -
Advertiser: own ad campaign and aggregate performance. - Regional
coordinator: assigned region and least-privilege fields. - Household:
own records and privacy rights.

### 9.3 Data lifecycle

Collect → validate → use for stated purpose → disclose only as
authorized → retain for approved period → anonymize/delete when
permitted and required.

### 9.4 Data subject rights

Provide channels and operational SLA for access, correction, withdrawal,
deletion, objection and complaint as applicable under governing law.
Exact statutory timelines and exceptions must be validated by legal
counsel.

------------------------------------------------------------------------

## 10. UI/UX and Design System requirements

### 10.1 Brand direction

-   Brand: Sejuta Masjid, Sejuta WiFi.
-   Tagline: Dari Umat, Untuk Umat.
-   Tone: trustworthy, warm, transparent, community-oriented.
-   Visual: modern, minimal, professional, readable.
-   Avoid manipulative donation patterns, excessive gradients, clutter
    and unsubstantiated claims.

### 10.2 Design tokens baseline

``` css
:root {
  --brand-navy: #102F60;
  --brand-blue: #1769C2;
  --brand-cyan: #56B8E8;
  --success: #15803D;
  --warning: #B45309;
  --danger: #B91C1C;
  --text-primary: #172033;
  --text-secondary: #5B6474;
  --surface: #FFFFFF;
  --surface-subtle: #F5F7FA;
  --border: #E2E8F0;
  --font-family: Inter, Aptos, system-ui, sans-serif;
  --radius-sm: 6px;
  --radius-md: 10px;
  --radius-lg: 16px;
  --space-1: 4px;
  --space-2: 8px;
  --space-3: 12px;
  --space-4: 16px;
  --space-6: 24px;
  --space-8: 32px;
}
```

### 10.3 Typography and layout

-   Body 14--16 px.
-   Label 12--14 px.
-   Desktop H1 28--36 px; mobile H1 24--30 px.
-   Line height 1.45--1.65.
-   Content width maximum approximately 1200 px.
-   Mobile-first single-column forms.
-   Use readable line length and clear hierarchy.

### 10.4 Component library

-   Button variants and states.
-   Form input, select, textarea, checkbox, radio.
-   OTP input.
-   Status badge.
-   Campaign progress component.
-   Data table with filters and pagination.
-   Responsive card list.
-   File uploader with validation.
-   Map and location picker.
-   Confirmation dialog.
-   Toast and notification center.
-   Empty/loading/error/offline states.
-   Audit timeline.
-   Consent disclosure component.
-   Assignment detail and job event timeline.
-   Service lifecycle component.

### 10.5 Accessibility

Target WCAG 2.2 AA: - keyboard navigation; - visible focus; - semantic
labels; - sufficient contrast; - screen-reader announcements; -
non-color status indicators; - touch target minimum 44x44 CSS px; -
reduced motion support; - accessible error summaries.

### 10.6 Responsive breakpoints

Use project design tokens and responsive layout rather than hard-coded
device assumptions. Test at 360 px, 390 px, 768 px, 1024 px and wide
desktop.

------------------------------------------------------------------------

## 11. Technical and integration requirements

### 11.1 Canonical stack

-   Frontend: Next.js, React, TypeScript.
-   PWA: installable, responsive and offline-aware for safe read-only
    surfaces.
-   UI: Tailwind CSS and shared component package.
-   Backend: Python FastAPI.
-   Database: Supabase PostgreSQL.
-   Auth: Supabase Auth with application authorization.
-   Storage: private Supabase Storage buckets.
-   Background jobs: durable queue/outbox worker.
-   API: versioned REST/OpenAPI.
-   Maps: provider adapter.
-   Messaging: WhatsApp/email provider adapters.
-   Hosting: production-grade cloud environment.

### 11.2 Monorepo structure

``` text
repo/
├── apps/
│   ├── web/
│   ├── admin/
│   ├── api/
│   └── worker/
├── packages/
│   ├── ui/
│   ├── design-tokens/
│   ├── api-client/
│   ├── schemas/
│   ├── auth/
│   └── config/
├── services/
│   ├── integrations/
│   ├── notification/
│   └── reporting/
├── infra/
│   ├── supabase/migrations/
│   ├── supabase/tests/
│   ├── deployment/
│   ├── security/
│   └── observability/
├── docs/
├── scripts/
├── AGENTS.md
├── CONTRIBUTING.md
├── SECURITY.md
└── README.md
```

### 11.3 Service/repository organization

Backend begins as modular monolith with independently testable bounded
contexts: - identity; - organizations; - mosques; - campaigns; -
households; - consent/privacy; - ISP registry; - ISP allocation; -
service jobs; - mosque WiFi; - sponsors; - advertising; - finance; -
support; - notifications; - analytics; - audit.

Each module must have domain logic, use cases, repository interface,
persistence adapter, API router, policy and tests. Microservices are not
required for MVP.

### 11.4 API standards

-   Prefix `/api/v1`.
-   UUID identifiers.
-   UTC `timestamptz`.
-   Pydantic request/response validation.
-   Consistent error envelope.
-   Cursor pagination for large collections.
-   Idempotency keys for critical writes.
-   Request/correlation IDs.
-   OpenAPI contract tests.
-   No business logic or secrets in frontend.

### 11.5 External integration requirements

-   ISP APIs are optional and provider-specific; restricted
    portal/manual workflow is acceptable initially.
-   Webhooks must be signed and replay-protected.
-   Provider credentials in managed secret storage.
-   Retries use idempotency and dead-letter handling.
-   Notification providers must respect user preferences and applicable
    consent.
-   Payment integration is enabled only if business/legal flows require
    platform collection.

------------------------------------------------------------------------

## 12. Security, privacy and compliance requirements

### 12.1 Security baseline

-   MFA mandatory for Super Admin and privileged roles.
-   Step-up authentication for sensitive actions.
-   RBAC plus resource, field and assignment scopes.
-   FastAPI is the authoritative authorization layer.
-   Supabase RLS is defense-in-depth.
-   No direct browser access to privileged tables.
-   No service-role key in client bundle.
-   TLS in transit and encryption at rest.
-   Private storage and short-lived signed URLs.
-   Rate limiting, OTP abuse prevention and bot protection.
-   CSP, HSTS, secure cookies and CSRF protection where applicable.
-   Dependency, secret, SAST and container scanning.
-   Backup and restore testing.
-   Security incident response and breach register.
-   Penetration test before national rollout.

### 12.2 Data privacy

-   Document controller/processor roles per processing activity.
-   Purpose limitation and data minimization.
-   Versioned privacy notice.
-   Purpose-specific consent where consent is the lawful basis.
-   Separate optional marketing consent.
-   Data sharing agreements with ISP.
-   Data retention schedule approved by legal/compliance.
-   Access and disclosure audit.
-   Data subject request handling.
-   Deletion/anonymization across primary data, storage and derived
    datasets where legally required.

### 12.3 ISP data disclosure

A lead is disclosed only after: 1. campaign and assignment are valid; 2.
ISP partner is approved and contract is active; 3. data fields are
limited to the job; 4. purpose and lawful basis are documented; 5.
consent is recorded where applicable; 6. access grant has
expiry/revocation; 7. access event is logged.

### 12.4 Compliance review gates

Before production: - legal review of telecom/platform role and
licensing; - legal review of privacy notice and processing basis; -
controller/processor mapping; - ISP agreement and data processing
terms; - advertising policy review; - sponsor contract and restricted
fund terms; - tax/accounting treatment of commissions and sponsorship; -
consumer disclosures and cancellation terms.

This PRD is not a legal opinion or regulatory certification.

------------------------------------------------------------------------

## 13. Non-functional requirements

  -----------------------------------------------------------------------
  Category                            Requirement
  ----------------------------------- -----------------------------------
  Performance                         Public campaign read API target p95
                                      \< 500 ms under agreed pilot load,
                                      excluding third-party calls

  Admin performance                   Common filtered list API target p95
                                      \< 800 ms under agreed pilot load

  Availability                        Pilot target 99.5%; national SLA to
                                      be approved

  Scalability                         Load test at 10x forecast pilot
                                      concurrency before national
                                      expansion

  Security                            OWASP-aligned testing and
                                      independent penetration test before
                                      national rollout

  Accessibility                       WCAG 2.2 AA target

  Localization                        Indonesian (`id-ID`) first;
                                      timezone-aware display

  Data integrity                      Transactional campaign count and
                                      financial ledger invariants

  Reliability                         Durable outbox, retry, idempotency
                                      and dead-letter handling

  Recovery                            RPO/RTO defined and tested before
                                      production

  Observability                       Logs, metrics, traces, alerts and
                                      operational dashboards

  Maintainability                     Modular domain code, typed
                                      contracts, documented ADRs

  Portability                         Provider adapters and
                                      infrastructure-as-code where
                                      practical
  -----------------------------------------------------------------------

Targets are initial engineering objectives and must be load-tested and
budget-approved.

------------------------------------------------------------------------

## 14. Reporting requirements

### 14.1 Super Admin overview

-   total registered/verified mosques;
-   campaigns by lifecycle state;
-   valid interest forms;
-   target reached campaigns;
-   ISP validation backlog;
-   assigned jobs and overdue jobs;
-   active mosque WiFi services;
-   renewal due and expired services;
-   approved ISP partners;
-   sponsorship commitments and allocations;
-   advertising revenue;
-   commission eligible/pending/settled;
-   campaign contribution margin;
-   privacy/security incidents.

### 14.2 ISP report

Each ISP sees only: - assigned job count; - job status and due date; -
coverage outcomes for assigned resources; - installation completion and
SLA; - its own commission/settlement statements.

### 14.3 Mosque report

-   campaign progress;
-   campaign milestones;
-   service provider and service status;
-   service activation and end date;
-   outage/support status;
-   renewal status.

### 14.4 Sponsor report

-   contracted amount and allocation;
-   supported mosque/campaign count;
-   services activated;
-   service duration;
-   aggregate regional impact;
-   financial reconciliation.

No report should reveal household identities unless there is a
separately justified and authorized legal basis.

------------------------------------------------------------------------

## 15. MVP scope and release gates

### 15.1 MVP release scope

P0 modules: 1. Public Discovery. 2. Mosque registration and
verification. 3. Campaign management. 4. Household interest form and
consent. 5. ISP registry and approval. 6. Central ISP assignment. 7.
Restricted ISP job portal. 8. Installation and mosque WiFi activation.
9. Super Admin control plane. 10. Audit, privacy and security
foundation.

P1 modules for operational sustainability: - sponsorship and CSR; -
advertising center; - finance and commission; - regional management; -
advanced analytics; - renewal automation; - advanced support operations.

Some basic sponsorship/funding and finance records must exist in MVP if
needed to substantiate the 12-month mosque service commitment.

### 15.2 Release gates

**Gate A --- Business readiness** - ISP agreement template and service
funding model approved. - Mosque participation terms approved. -
Customer interest and subscription disclosures approved. - Data roles
and privacy notices reviewed.

**Gate B --- Technical readiness** - Migrations and RLS tests pass. -
RBAC/assignment tests pass. - Core API contracts pass. - Background
worker retry and idempotency pass. - Backup/restore verified.

**Gate C --- Operational readiness** - Support and escalation owners
assigned. - ISP coverage and job execution validated. - Mosque service
activation evidence process tested. - Renewal monitoring enabled.

**Gate D --- Pilot launch** - 10 pilot mosques approved. - Campaign and
customer funnel verified. - No unresolved critical/high security
findings. - All public claims and campaign disclosures approved.

**Gate E --- National expansion** - Pilot economics positive or an
explicitly approved subsidy model exists. - ISP coverage and support
capacity verified region by region. - Privacy/security and incident
response proven. - Operational SLA and funding renewal pipeline
established.

------------------------------------------------------------------------

## 16. QA and acceptance test catalogue

### 16.1 Campaign

-   Campaign cannot be published for unverified mosque.
-   Default target is 25.
-   25 concurrent valid submissions do not overcount.
-   Duplicate household does not increment counter.
-   Withdrawn/invalid records do not count.
-   Target reached event fires exactly once.
-   Campaign target reached is not rendered as service active.

### 16.2 Household and privacy

-   Unverified phone cannot count as valid.
-   Consent notice version is stored.
-   Marketing consent is separate.
-   ISP disclosure is blocked when required authorization is absent.
-   Household can access only own records.
-   Withdrawal removes future disclosure eligibility according to
    policy.
-   Data subject request is trackable.

### 16.3 ISP

-   Pending/rejected/suspended ISP cannot receive assignment.
-   ISP cannot enumerate unassigned leads.
-   ISP A cannot access ISP B jobs.
-   ISP cannot change campaign target or choose assignment.
-   Expired/revoked assignment denies access.
-   Field-level response excludes non-required PII.
-   Every access and job event is logged.

### 16.4 Service

-   Mosque service cannot become active without verified evidence.
-   Service start/end dates are valid.
-   12-month duration follows contract terms.
-   Renewal reminders are scheduled.
-   Service expiration updates public status accurately.

### 16.5 Finance

-   Commission event is created once per qualifying activation.
-   Duplicate webhook does not duplicate commission.
-   Reversal is recorded without deleting original entry.
-   Ledger journal balances.
-   Sponsor allocation cannot exceed available funding.
-   Settlement approval follows segregation of duties.

### 16.6 Advertising

-   Unapproved creative cannot publish.
-   Sponsored placement is labeled.
-   Prohibited content is blocked.
-   Household PII is not used as an ad targeting input.
-   Ad reporting filters bot/fraud events.

### 16.7 Security

-   Role escalation is denied.
-   IDOR tests pass.
-   CSRF/XSS/SQLi protections are tested.
-   Rate limits protect OTP and form endpoints.
-   Signed URLs expire.
-   Secrets are absent from client bundles and repository.
-   Audit records cannot be modified by normal application roles.

------------------------------------------------------------------------

## 17. Implementation roadmap

  -----------------------------------------------------------------------
  Phase                   Scope                   Exit criteria
  ----------------------- ----------------------- -----------------------
  00                      Product governance,     Business and compliance
                          ADRs, legal/privacy     baseline approved
                          decisions               

  01                      Identity,               Role/resource
                          organizations, RBAC,    authorization tested
                          MFA                     

  02                      Mosque onboarding and   Mosque lifecycle
                          verification            end-to-end

  03                      Campaign engine and     Campaign lifecycle and
                          public discovery        target counter correct

  04                      Household interest and  Form, OTP,
                          consent                 deduplication and
                                                  privacy pass

  05                      ISP registry and        Only approved ISP can
                          partner approval        operate

  06                      ISP allocation and      Assignment and field
                          restricted jobs         scopes proven

  07                      Installation and mosque Evidence-based 12-month
                          WiFi lifecycle          activation

  08                      Sponsor, CSR,           Funding and
                          advertising and finance monetization controls
                                                  pass

  09                      Super Admin analytics,  National control plane
                          regional ops and        complete
                          support                 

  10                      Security, performance,  Release gates pass
                          DR and production       
                          readiness               
  -----------------------------------------------------------------------

Phases may overlap only where dependencies and acceptance criteria
remain satisfied. Do not skip security/privacy foundations to accelerate
UI delivery.

------------------------------------------------------------------------

## 18. Definition of Done

A requirement is done only when: - implemented in frontend and/or
backend as specified; - API contract and error states documented; -
authorization and negative tests pass; - database migration and
constraints reviewed; - audit and privacy behavior implemented; -
responsive and accessible UI complete; - loading, empty, error, offline
and permission states handled; - integration tests and evidence
attached; - telemetry and runbook available; - no demo/mock fallback
replaces real integration; - acceptance criteria signed off by Product
and QA.

------------------------------------------------------------------------

## 19. Open decisions before production

1.  Exact legal structure and licensing classification of platform
    activities.
2.  ISP contracts, SLA, price and service subsidy mechanism.
3.  Controller/processor allocation for each data flow.
4.  Final retention periods and privacy notice.
5.  ISP coverage verification method.
6.  Whether subscription payment occurs directly with ISP or through
    platform.
7.  Commission amount and revenue-sharing model.
8.  Sponsor funding collection and accounting treatment.
9.  Ad categories, moderation and advertiser terms.
10. Hosting, queue, monitoring and disaster recovery provider.
11. WhatsApp/OTP provider and cost.
12. Pilot geography and ISP capacity.
13. Final brand identity, logo and approved campaign language.

These are explicit decision gates, not permission to invent values
during implementation.

------------------------------------------------------------------------

## 20. Final product decision

**MASTER_PRD_v1.1 is the approved product baseline.**

The platform is a centralized, platform-controlled community
connectivity ecosystem. Super Admin controls mosque programs, campaigns,
customer-interest operations, ISP selection and allocation, sponsorship,
advertising, finance, service lifecycle and governance. ISP partners
register and, after approval, execute only assigned service jobs through
restricted interfaces. FastAPI is the authoritative business API;
Supabase PostgreSQL is the primary system of record; frontend
applications are mobile-first and use typed APIs. Security, privacy,
auditability and evidence-based service activation are mandatory
foundations.

This PRD defines what the product must do. It does not claim that code,
migrations, integrations, legal reviews, security certification or
production deployment have already been completed.
