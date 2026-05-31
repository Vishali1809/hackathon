// ==========================================================================
// DriveLegal - AI Traffic Law Intelligence Engine
// Features: Real GPS Geofencing, Claude AI Chatbot, IndexedDB Offline,
//           Challan Calculator, Global Coverage (6 Countries)
// ==========================================================================

// ── Global State ──────────────────────────────────────────────────────────
const appState = {
    country: localStorage.getItem('drivelegal_last_country') || 'IND',
    state:   localStorage.getItem('drivelegal_last_state')   || 'TN',
    city:    localStorage.getItem('drivelegal_last_city')    || 'Chennai',
    isOffline: false,
    vehicleType: 'four-wheeler',
    apiKey: localStorage.getItem('drivelegal_api_key') || '',
    groqModel: 'llama-3.3-70b-versatile', // Groq model to use
    chatHistory: [],       // Conversation history for Groq API
    dbReady: false         // IndexedDB readiness flag
};
let isSyncingLocation = false;

// ── Legal Database (Multi-Country) ────────────────────────────────────────
const legalDatabase = {
    // ── INDIA ─────────────────────────────────────────────────────────────
    IND: {
        currency: '₹', currencyCode: 'INR',
        legalFramework: 'Motor Vehicles Act 1988 (Amended 2019)',
        states: {
            KA: {
                name: 'Karnataka', cities: ['Bengaluru', 'Mysuru', 'Mangaluru'],
                stateAddition: 'Karnataka Motor Vehicle Rules 2020',
                violations: {
                    speeding:     { code:'MVA §183(1)', name:'Over Speeding (LMV)', category:'Speed', baseFine:1000, stateAdd:1000, localCompounding:{Bengaluru:500,Mysuru:0,Mangaluru:200}, vehicleModifiers:{'two-wheeler':0.5,'four-wheeler':1.0,'commercial':2.0}, explanation:'Driving speed exceeding permissible road limits.', clause:'Section 183 of the Motor Vehicles Act.', warning:'Repeat offense within 3 years leads to 1-month license suspension.' },
                    safety:       { code:'MVA §194D/B', name:'No Helmet / Seatbelt', category:'Safety', baseFine:1000, stateAdd:0, localCompounding:{Bengaluru:0,Mysuru:0,Mangaluru:0}, vehicleModifiers:{'two-wheeler':1.0,'four-wheeler':1.0,'commercial':1.0}, explanation:'Failing to wear protective headgear or seatbelt.', clause:'Section 194D (Helmet) & Section 194B (Seatbelt) of MVA.', warning:'Bengaluru: Riding without helmet may result in 3-month on-spot license suspension.' },
                    license:      { code:'MVA §181', name:'Driving Without License', category:'Documents', baseFine:5000, stateAdd:0, localCompounding:{Bengaluru:1000,Mysuru:0,Mangaluru:500}, vehicleModifiers:{'two-wheeler':0.8,'four-wheeler':1.0,'commercial':2.0}, explanation:'Driving a motor vehicle without an active valid driving license.', clause:'Section 181 Motor Vehicles Act 1988.', warning:'Commercial vehicle operators without permit face immediate impoundment.' },
                    substances:   { code:'MVA §185', name:'Drunk Driving (BAC >30mg)', category:'Substances', baseFine:10000, stateAdd:5000, localCompounding:{Bengaluru:2000,Mysuru:1000,Mangaluru:1500}, vehicleModifiers:{'two-wheeler':1.0,'four-wheeler':1.0,'commercial':2.5}, explanation:'Driving under influence of alcohol or narcotics.', clause:'Section 185 MVA. BAC limit: 0.03% (30mg per 100ml blood).', warning:'Imprisonment up to 6 months for first offense. No spot settlement permitted.' },
                    environmental:{ code:'MVA §190(2)', name:'No Valid PUC Certificate', category:'Environmental', baseFine:10000, stateAdd:2000, localCompounding:{Bengaluru:1000,Mysuru:500,Mangaluru:500}, vehicleModifiers:{'two-wheeler':0.3,'four-wheeler':1.0,'commercial':1.5}, explanation:'Operating without valid emissions certification.', clause:'Section 190(2) Motor Vehicles Act.', warning:'Expired PUC invalidates insurance claims in accidents.' },
                    mobile:       { code:'MVA §184', name:'Using Mobile While Driving', category:'Mobile', baseFine:5000, stateAdd:0, localCompounding:{Bengaluru:500,Mysuru:0,Mangaluru:0}, vehicleModifiers:{'two-wheeler':1.0,'four-wheeler':1.0,'commercial':1.5}, explanation:'Handheld mobile phone usage while vehicle is in motion.', clause:'Section 184 MVA (Dangerous driving).', warning:'Repeat offense: license suspension for 3 months.' },
                    parking:      { code:'MVA §122', name:'Wrong Parking / No Parking Zone', category:'Parking', baseFine:500, stateAdd:0, localCompounding:{Bengaluru:500,Mysuru:200,Mangaluru:200}, vehicleModifiers:{'two-wheeler':0.5,'four-wheeler':1.0,'commercial':2.0}, explanation:'Parking in prohibited, tow-away, or no-parking zones.', clause:'Section 122 Motor Vehicles Act.', warning:'Vehicle may be towed. Towing charges apply additionally.' }
                }
            },
            MH: {
                name: 'Maharashtra', cities: ['Mumbai', 'Pune', 'Nagpur'],
                stateAddition: 'Maharashtra Motor Vehicle Rules (Amended)',
                violations: {
                    speeding:     { code:'MVA §183(1)', name:'Over Speeding (LMV)', category:'Speed', baseFine:1000, stateAdd:1500, localCompounding:{Mumbai:1000,Pune:500,Nagpur:300}, vehicleModifiers:{'two-wheeler':0.5,'four-wheeler':1.0,'commercial':2.5}, explanation:'Exceeding speed limits in state boundaries.', clause:'Section 183 MVA with Maharashtra scale rules.', warning:'Mumbai: Speeding on bridges triggers auto e-challan and license points.' },
                    safety:       { code:'MVA §194D/B', name:'No Helmet / Seatbelt', category:'Safety', baseFine:1000, stateAdd:500, localCompounding:{Mumbai:500,Pune:200,Nagpur:100}, vehicleModifiers:{'two-wheeler':1.0,'four-wheeler':1.0,'commercial':1.0}, explanation:'Failing to wear ISI helmet or seatbelt.', clause:'Section 194B (Seatbelt) and 194D (Helmet).', warning:'Co-passenger seatbelt actively enforced in Mumbai with matching fines.' },
                    license:      { code:'MVA §181', name:'Driving Without License', category:'Documents', baseFine:5000, stateAdd:2000, localCompounding:{Mumbai:1000,Pune:500,Nagpur:300}, vehicleModifiers:{'two-wheeler':0.7,'four-wheeler':1.0,'commercial':2.0}, explanation:'Driving without active physical or DigiLocker license.', clause:'Section 181 Motor Vehicles Act 1988.', warning:'Allowing unauthorized person to drive your vehicle: additional ₹5,000 fine.' },
                    substances:   { code:'MVA §185', name:'Drunk Driving (BAC >30mg)', category:'Substances', baseFine:10000, stateAdd:10000, localCompounding:{Mumbai:5000,Pune:3000,Nagpur:2000}, vehicleModifiers:{'two-wheeler':1.0,'four-wheeler':1.0,'commercial':3.0}, explanation:'Driving in state of intoxication.', clause:'Section 185 MVA and Maharashtra state rules.', warning:'Repeat offense in Mumbai: license cancellation + court trial up to 2 years prison.' },
                    environmental:{ code:'MVA §190(2)', name:'No Valid PUC Certificate', category:'Environmental', baseFine:10000, stateAdd:0, localCompounding:{Mumbai:1000,Pune:1000,Nagpur:500}, vehicleModifiers:{'two-wheeler':0.5,'four-wheeler':1.0,'commercial':2.0}, explanation:'Emissions standard violation.', clause:'Section 190(2) Motor Vehicles Act.', warning:'PUC must be updated every 6 months for older vehicles in Mumbai metro area.' },
                    mobile:       { code:'MVA §184', name:'Using Mobile While Driving', category:'Mobile', baseFine:5000, stateAdd:1000, localCompounding:{Mumbai:1000,Pune:500,Nagpur:200}, vehicleModifiers:{'two-wheeler':1.0,'four-wheeler':1.0,'commercial':1.5}, explanation:'Handheld mobile usage while driving.', clause:'Section 184 MVA Dangerous Driving.', warning:'Mumbai Police operate mobile enforcement cameras on Western Express Highway.' },
                    parking:      { code:'MVA §122', name:'Illegal Parking', category:'Parking', baseFine:500, stateAdd:200, localCompounding:{Mumbai:1000,Pune:400,Nagpur:200}, vehicleModifiers:{'two-wheeler':0.5,'four-wheeler':1.0,'commercial':2.0}, explanation:'Parking in restricted or prohibited zones.', clause:'Section 122 MVA + BMC bye-laws.', warning:'Mumbai: Vehicles on yellow lines are towed with ₹2,000+ towing fee.' }
                }
            },
            DL: {
                name: 'Delhi', cities: ['New Delhi', 'Dwarka', 'Noida Border'],
                stateAddition: 'Delhi Traffic Police Compounding Schedule',
                violations: {
                    speeding:     { code:'MVA §183(1)', name:'Over Speeding (LMV)', category:'Speed', baseFine:1000, stateAdd:1000, localCompounding:{'New Delhi':1000,Dwarka:500,'Noida Border':500}, vehicleModifiers:{'two-wheeler':0.5,'four-wheeler':1.0,'commercial':2.0}, explanation:'Exceeding speed limits.', clause:'Section 183 MVA with Delhi local rules.', warning:'Delhi operates radar speed cameras. Automatic SMS challans sent immediately.' },
                    safety:       { code:'MVA §194D/B', name:'No Helmet / Seatbelt', category:'Safety', baseFine:1000, stateAdd:0, localCompounding:{'New Delhi':500,Dwarka:200,'Noida Border':200}, vehicleModifiers:{'two-wheeler':1.0,'four-wheeler':1.0,'commercial':1.0}, explanation:'No helmet or seatbelt.', clause:'MVA Sections 194B & 194D.', warning:'Half-helmets considered violations. Pillion helmet also mandatory.' },
                    license:      { code:'MVA §181', name:'Driving Without License', category:'Documents', baseFine:5000, stateAdd:1000, localCompounding:{'New Delhi':1000,Dwarka:500,'Noida Border':500}, vehicleModifiers:{'two-wheeler':0.8,'four-wheeler':1.0,'commercial':2.0}, explanation:'Driving without valid license.', clause:'Section 181 MVA.', warning:'Minor driving: guardian fined ₹25,000, vehicle registration cancelled.' },
                    substances:   { code:'MVA §185', name:'Drunk Driving', category:'Substances', baseFine:10000, stateAdd:5000, localCompounding:{'New Delhi':5000,Dwarka:2000,'Noida Border':2000}, vehicleModifiers:{'two-wheeler':1.0,'four-wheeler':1.0,'commercial':2.5}, explanation:'Driving under influence.', clause:'Section 185 MVA.', warning:'Delhi Police impounds vehicles. Guarantor needed for release.' },
                    environmental:{ code:'MVA §190(2)', name:'No Valid PUC Certificate', category:'Environmental', baseFine:10000, stateAdd:0, localCompounding:{'New Delhi':2000,Dwarka:1000,'Noida Border':1000}, vehicleModifiers:{'two-wheeler':0.5,'four-wheeler':1.0,'commercial':2.0}, explanation:'Emissions violation.', clause:'Section 190(2) MVA.', warning:'During peak pollution: no PUC vehicles banned from city entry.' },
                    mobile:       { code:'MVA §184', name:'Using Mobile While Driving', category:'Mobile', baseFine:5000, stateAdd:0, localCompounding:{'New Delhi':1000,Dwarka:500,'Noida Border':500}, vehicleModifiers:{'two-wheeler':1.0,'four-wheeler':1.0,'commercial':1.5}, explanation:'Mobile phone use in motion.', clause:'Section 184 MVA.', warning:'Delhi targets mobile offenders near school zones with double fines.' },
                    parking:      { code:'MVA §122', name:'Illegal Parking', category:'Parking', baseFine:500, stateAdd:0, localCompounding:{'New Delhi':2000,Dwarka:500,'Noida Border':500}, vehicleModifiers:{'two-wheeler':0.5,'four-wheeler':1.0,'commercial':2.0}, explanation:'Parking violations.', clause:'Section 122 MVA + Delhi bye-laws.', warning:'Central Delhi: CCTV-based challan system. Towing fee: ₹2,500.' }
                }
            },
            TN: {
                name: 'Tamil Nadu', cities: ['Chennai', 'Coimbatore', 'Madurai'],
                stateAddition: 'Tamil Nadu Motor Vehicles Rules 1989 (Amended)',
                violations: {
                    speeding:     { code:'MVA §183(1)', name:'Over Speeding (LMV)', category:'Speed', baseFine:1000, stateAdd:1000, localCompounding:{Chennai:500,Coimbatore:300,Madurai:200}, vehicleModifiers:{'two-wheeler':0.5,'four-wheeler':1.0,'commercial':2.0}, explanation:'Driving speed exceeding permissible road limits.', clause:'Section 183 of the Motor Vehicles Act.', warning:'Repeat offense within 3 years leads to 1-month license suspension.' },
                    safety:       { code:'MVA §194D/B', name:'No Helmet / Seatbelt', category:'Safety', baseFine:1000, stateAdd:0, localCompounding:{Chennai:0,Coimbatore:0,Madurai:0}, vehicleModifiers:{'two-wheeler':1.0,'four-wheeler':1.0,'commercial':1.0}, explanation:'Failing to wear protective headgear or seatbelt.', clause:'Section 194D (Helmet) & Section 194B (Seatbelt) of MVA.', warning:'Tamil Nadu: Strict enforcement of pillion rider helmets.' },
                    license:      { code:'MVA §181', name:'Driving Without License', category:'Documents', baseFine:5000, stateAdd:0, localCompounding:{Chennai:1000,Coimbatore:500,Madurai:500}, vehicleModifiers:{'two-wheeler':0.8,'four-wheeler':1.0,'commercial':2.0}, explanation:'Driving a motor vehicle without an active valid driving license.', clause:'Section 181 Motor Vehicles Act 1988.', warning:'Commercial vehicle operators without permit face immediate impoundment.' },
                    substances:   { code:'MVA §185', name:'Drunk Driving (BAC >30mg)', category:'Substances', baseFine:10000, stateAdd:5000, localCompounding:{Chennai:2000,Coimbatore:1000,Madurai:1000}, vehicleModifiers:{'two-wheeler':1.0,'four-wheeler':1.0,'commercial':2.5}, explanation:'Driving under influence of alcohol or narcotics.', clause:'Section 185 MVA. BAC limit: 0.03% (30mg per 100ml blood).', warning:'Imprisonment up to 6 months for first offense. No spot settlement permitted.' },
                    environmental:{ code:'MVA §190(2)', name:'No Valid PUC Certificate', category:'Environmental', baseFine:10000, stateAdd:2000, localCompounding:{Chennai:1000,Coimbatore:500,Madurai:500}, vehicleModifiers:{'two-wheeler':0.3,'four-wheeler':1.0,'commercial':1.5}, explanation:'Operating without valid emissions certification.', clause:'Section 190(2) Motor Vehicles Act.', warning:'Expired PUC invalidates insurance claims in accidents.' },
                    mobile:       { code:'MVA §184', name:'Using Mobile While Driving', category:'Mobile', baseFine:5000, stateAdd:0, localCompounding:{Chennai:500,Coimbatore:200,Madurai:200}, vehicleModifiers:{'two-wheeler':1.0,'four-wheeler':1.0,'commercial':1.5}, explanation:'Handheld mobile phone usage while vehicle is in motion.', clause:'Section 184 MVA (Dangerous driving).', warning:'Repeat offense: license suspension for 3 months.' },
                    parking:      { code:'MVA §122', name:'Wrong Parking / No Parking Zone', category:'Parking', baseFine:500, stateAdd:0, localCompounding:{Chennai:500,Coimbatore:200,Madurai:200}, vehicleModifiers:{'two-wheeler':0.5,'four-wheeler':1.0,'commercial':2.0}, explanation:'Parking in prohibited, tow-away, or no-parking zones.', clause:'Section 122 Motor Vehicles Act.', warning:'Vehicle may be towed. Towing charges apply additionally.' }
                }
            },
            KL: {
                name: 'Kerala', cities: ['Kochi', 'Thiruvananthapuram', 'Kozhikode'],
                stateAddition: 'Kerala Motor Vehicles Rules 1989 (Amended)',
                violations: {
                    speeding:     { code:'MVA §183(1)', name:'Over Speeding (LMV)', category:'Speed', baseFine:1000, stateAdd:1000, localCompounding:{Kochi:500,Thiruvananthapuram:500,Kozhikode:300}, vehicleModifiers:{'two-wheeler':0.5,'four-wheeler':1.0,'commercial':2.0}, explanation:'Driving speed exceeding permissible road limits.', clause:'Section 183 of the Motor Vehicles Act.', warning:'Kerala: High number of automated speed cameras (AI cameras) active on highways.' },
                    safety:       { code:'MVA §194D/B', name:'No Helmet / Seatbelt', category:'Safety', baseFine:1000, stateAdd:0, localCompounding:{Kochi:0,Thiruvananthapuram:0,Kozhikode:0}, vehicleModifiers:{'two-wheeler':1.0,'four-wheeler':1.0,'commercial':1.0}, explanation:'Failing to wear protective headgear or seatbelt.', clause:'Section 194D (Helmet) & Section 194B (Seatbelt) of MVA.', warning:'Kerala: AI surveillance cameras actively fine drivers/passengers without seatbelts or helmets.' },
                    license:      { code:'MVA §181', name:'Driving Without License', category:'Documents', baseFine:5000, stateAdd:0, localCompounding:{Kochi:1000,Thiruvananthapuram:1000,Kozhikode:500}, vehicleModifiers:{'two-wheeler':0.8,'four-wheeler':1.0,'commercial':2.0}, explanation:'Driving a motor vehicle without an active valid driving license.', clause:'Section 181 Motor Vehicles Act 1988.', warning:'Commercial vehicle operators without permit face immediate impoundment.' },
                    substances:   { code:'MVA §185', name:'Drunk Driving (BAC >30mg)', category:'Substances', baseFine:10000, stateAdd:5000, localCompounding:{Kochi:2000,Thiruvananthapuram:2000,Kozhikode:1000}, vehicleModifiers:{'two-wheeler':1.0,'four-wheeler':1.0,'commercial':2.5}, explanation:'Driving under influence of alcohol or narcotics.', clause:'Section 185 MVA. BAC limit: 0.03% (30mg per 100ml blood).', warning:'Imprisonment up to 6 months for first offense. No spot settlement permitted.' },
                    environmental:{ code:'MVA §190(2)', name:'No Valid PUC Certificate', category:'Environmental', baseFine:10000, stateAdd:2000, localCompounding:{Kochi:1000,Thiruvananthapuram:1000,Kozhikode:500}, vehicleModifiers:{'two-wheeler':0.3,'four-wheeler':1.0,'commercial':1.5}, explanation:'Operating without valid emissions certification.', clause:'Section 190(2) Motor Vehicles Act.', warning:'Expired PUC invalidates insurance claims in accidents.' },
                    mobile:       { code:'MVA §184', name:'Using Mobile While Driving', category:'Mobile', baseFine:5000, stateAdd:0, localCompounding:{Kochi:500,Thiruvananthapuram:500,Kozhikode:200}, vehicleModifiers:{'two-wheeler':1.0,'four-wheeler':1.0,'commercial':1.5}, explanation:'Handheld mobile phone usage while vehicle is in motion.', clause:'Section 184 MVA (Dangerous driving).', warning:'Repeat offense: license suspension for 3 months.' },
                    parking:      { code:'MVA §122', name:'Wrong Parking / No Parking Zone', category:'Parking', baseFine:500, stateAdd:0, localCompounding:{Kochi:500,Thiruvananthapuram:500,Kozhikode:200}, vehicleModifiers:{'two-wheeler':0.5,'four-wheeler':1.0,'commercial':2.0}, explanation:'Parking in prohibited, tow-away, or no-parking zones.', clause:'Section 122 Motor Vehicles Act.', warning:'Vehicle may be towed. Towing charges apply additionally.' }
                }
            }
        }
    },

    // ── UNITED STATES ─────────────────────────────────────────────────────
    USA: {
        currency: '$', currencyCode: 'USD',
        legalFramework: 'Federal Motor Vehicle Safety Standards (FMVSS) + State Vehicle Codes',
        states: {
            CA: {
                name: 'California', cities: ['Los Angeles', 'San Francisco', 'San Diego'],
                stateAddition: 'CA Vehicle Code Adjustments & Penalty Assessments',
                violations: {
                    speeding:     { code:'CVC 22350', name:'Speeding (1-15 mph over)', category:'Speed', baseFine:100, stateAdd:120, localCompounding:{'Los Angeles':30,'San Francisco':50,'San Diego':25}, vehicleModifiers:{'two-wheeler':0.9,'four-wheeler':1.0,'commercial':2.5}, explanation:'Driving faster than reasonable and prudent for conditions.', clause:'California Vehicle Code Section 22350 (Basic Speed Law).', warning:'1 point added to DMV record. Insurance rates multiply significantly.' },
                    safety:       { code:'CVC 27315/27803', name:'No Seatbelt / No Helmet', category:'Safety', baseFine:50, stateAdd:112, localCompounding:{'Los Angeles':20,'San Francisco':30,'San Diego':15}, vehicleModifiers:{'two-wheeler':1.0,'four-wheeler':1.0,'commercial':1.0}, explanation:'No safety belt or motorcycle helmet worn.', clause:'CVC 27315 (Seatbelt) & CVC 27803 (Helmet).', warning:'Drivers can be ticketed for passengers under 16 not buckled.' },
                    license:      { code:'CVC 12500(a)', name:'Driving Without Valid License', category:'Documents', baseFine:150, stateAdd:150, localCompounding:{'Los Angeles':50,'San Francisco':80,'San Diego':40}, vehicleModifiers:{'two-wheeler':0.8,'four-wheeler':1.0,'commercial':2.0}, explanation:'Driving without holding a valid state license.', clause:'CVC 12500(a).', warning:'Can be charged as misdemeanor. Police may impound vehicle 30 days.' },
                    substances:   { code:'CVC 23152(a)', name:'DUI (BAC ≥ 0.08%)', category:'Substances', baseFine:1000, stateAdd:1500, localCompounding:{'Los Angeles':500,'San Francisco':600,'San Diego':400}, vehicleModifiers:{'two-wheeler':1.0,'four-wheeler':1.0,'commercial':2.0}, explanation:'Driving under influence of alcohol or drugs.', clause:'CVC 23152. BAC limit: 0.08% regular, 0.04% commercial.', warning:'First offense: 4-6 month suspension, ignition interlock device, up to $10,000 total.' },
                    environmental:{ code:'CVC 27153', name:'Excessive Smoke / Smog Violation', category:'Environmental', baseFine:100, stateAdd:150, localCompounding:{'Los Angeles':50,'San Francisco':50,'San Diego':30}, vehicleModifiers:{'two-wheeler':0.5,'four-wheeler':1.0,'commercial':2.0}, explanation:'Vehicle discharging excessive smoke or exhaust.', clause:'CVC 27153 + CA Health & Safety emissions standards.', warning:'Mandatory smog check and certified repair within 30 days.' },
                    mobile:       { code:'CVC 23123', name:'Handheld Mobile Phone Use', category:'Mobile', baseFine:50, stateAdd:100, localCompounding:{'Los Angeles':30,'San Francisco':50,'San Diego':20}, vehicleModifiers:{'two-wheeler':1.0,'four-wheeler':1.0,'commercial':1.5}, explanation:'Using handheld mobile device while driving.', clause:'CVC 23123 & 23123.5.', warning:'School zone violations doubled. Hands-free devices are mandatory.' },
                    parking:      { code:'CVC 22500', name:'Illegal Parking / Stopping', category:'Parking', baseFine:65, stateAdd:50, localCompounding:{'Los Angeles':73,'San Francisco':110,'San Diego':55}, vehicleModifiers:{'two-wheeler':0.5,'four-wheeler':1.0,'commercial':1.5}, explanation:'Parking in prohibited zones or blocking traffic.', clause:'CVC 22500.', warning:'LA: Parking meter overage adds $63+. Street cleaning violations trigger towing.' }
                }
            },
            TX: {
                name: 'Texas', cities: ['Houston', 'Austin', 'Dallas'],
                stateAddition: 'Texas Transportation Code Fee Schedule',
                violations: {
                    speeding:     { code:'TTC 545.351', name:'Speeding (1-10 mph over)', category:'Speed', baseFine:130, stateAdd:50, localCompounding:{Houston:40,Austin:35,Dallas:45}, vehicleModifiers:{'two-wheeler':0.9,'four-wheeler':1.0,'commercial':2.0}, explanation:'Exceeding posted speed limits.', clause:'Texas Transportation Code Section 545.351.', warning:'Fines double in active school zones or construction zones with workers present.' },
                    safety:       { code:'TTC 545.413', name:'No Seatbelt', category:'Safety', baseFine:50, stateAdd:100, localCompounding:{Houston:25,Austin:20,Dallas:30}, vehicleModifiers:{'two-wheeler':1.0,'four-wheeler':1.0,'commercial':1.0}, explanation:'Operating vehicle without wearing seatbelt properly.', clause:'TTC Section 545.413.', warning:'Motorcyclists under 21 must wear helmets; 21+ exempt only with insurance proof.' },
                    license:      { code:'TTC 521.021', name:'Driving Without License', category:'Documents', baseFine:100, stateAdd:100, localCompounding:{Houston:50,Austin:40,Dallas:50}, vehicleModifiers:{'two-wheeler':0.8,'four-wheeler':1.0,'commercial':2.0}, explanation:'Driving without valid Texas license.', clause:'TTC Section 521.021.', warning:'Repeat offenses lead to DWLI charge (Driving While License Invalid), carrying jail time.' },
                    substances:   { code:'TPC 49.04', name:'DWI (BAC ≥ 0.08%)', category:'Substances', baseFine:2000, stateAdd:1000, localCompounding:{Houston:500,Austin:400,Dallas:500}, vehicleModifiers:{'two-wheeler':1.0,'four-wheeler':1.0,'commercial':2.5}, explanation:'Operating motor vehicle while intoxicated.', clause:'Texas Penal Code 49.04. BAC: 0.08% regular, 0.04% commercial.', warning:"Texas 'No Refusal' policies: blood warrants obtained instantly. Minimum 3 days jail." },
                    environmental:{ code:'TTC 548.605', name:'Expired Safety/Emissions Inspection', category:'Environmental', baseFine:100, stateAdd:50, localCompounding:{Houston:20,Austin:20,Dallas:25}, vehicleModifiers:{'two-wheeler':0.5,'four-wheeler':1.0,'commercial':2.0}, explanation:'Operating vehicle with expired inspection sticker.', clause:'TTC Section 548.605.', warning:'Texas DMV refuses vehicle registration renewal without passed emissions.' },
                    mobile:       { code:'TTC 545.4251', name:'Handheld Mobile Use', category:'Mobile', baseFine:99, stateAdd:50, localCompounding:{Houston:0,Austin:0,Dallas:0}, vehicleModifiers:{'two-wheeler':1.0,'four-wheeler':1.0,'commercial':1.5}, explanation:'Using handheld mobile device while driving.', clause:'TTC Section 545.4251 (statewide ban since 2017).', warning:'School zone violations: fines up to $200.' },
                    parking:      { code:'TTC 545.302', name:'Illegal Parking / Stopping', category:'Parking', baseFine:65, stateAdd:25, localCompounding:{Houston:30,Austin:25,Dallas:35}, vehicleModifiers:{'two-wheeler':0.5,'four-wheeler':1.0,'commercial':1.5}, explanation:'Parking in prohibited or no-stopping zones.', clause:'TTC Section 545.302.', warning:'Towing applies in fire lane, handicap, or government zones immediately.' }
                }
            },
            NY: {
                name: 'New York', cities: ['New York City', 'Buffalo', 'Albany'],
                stateAddition: 'NY VTL Surcharges & Town/Village Court Fees',
                violations: {
                    speeding:     { code:'VTL 1180(d)', name:'Speeding (1-10 mph over)', category:'Speed', baseFine:150, stateAdd:93, localCompounding:{'New York City':85,Buffalo:40,Albany:35}, vehicleModifiers:{'two-wheeler':0.9,'four-wheeler':1.0,'commercial':2.2}, explanation:'Speeding violation under New York VTL.', clause:'NY Vehicle & Traffic Law Section 1180.', warning:'11 points in 18 months triggers mandatory license suspension.' },
                    safety:       { code:'VTL 1229-c', name:'No Seatbelt / No Helmet', category:'Safety', baseFine:50, stateAdd:88, localCompounding:{'New York City':50,Buffalo:25,Albany:20}, vehicleModifiers:{'two-wheeler':1.0,'four-wheeler':1.0,'commercial':1.0}, explanation:'No seatbelt or motorcycle helmet.', clause:'VTL Section 1229-c.', warning:'NY zero-tolerance policy. Points added for passenger safety violations.' },
                    license:      { code:'VTL 509(1)', name:'Unlicensed Operation', category:'Documents', baseFine:150, stateAdd:85, localCompounding:{'New York City':75,Buffalo:35,Albany:30}, vehicleModifiers:{'two-wheeler':0.8,'four-wheeler':1.0,'commercial':2.0}, explanation:'Driving without active valid license.', clause:'VTL Section 509(1).', warning:'Suspended license: Aggravated Unlicensed Operation (AUO) — criminal charge, jail.' },
                    substances:   { code:'VTL 1192(3)', name:'DWI (BAC ≥ 0.08%)', category:'Substances', baseFine:500, stateAdd:400, localCompounding:{'New York City':500,Buffalo:250,Albany:200}, vehicleModifiers:{'two-wheeler':1.0,'four-wheeler':1.0,'commercial':2.5}, explanation:'Operating under alcohol/drug influence.', clause:'VTL 1192. BAC: 0.08%. DWAI charged at 0.05%.', warning:'Even 0.05-0.07% BAC can result in DWAI charge with fines and suspension.' },
                    environmental:{ code:'VTL 306(b)', name:'Expired NY Safety/Emissions Inspection', category:'Environmental', baseFine:60, stateAdd:93, localCompounding:{'New York City':50,Buffalo:20,Albany:15}, vehicleModifiers:{'two-wheeler':0.5,'four-wheeler':1.0,'commercial':2.0}, explanation:'Expired NYS inspection sticker.', clause:'VTL Section 306(b).', warning:'NYC: Parking meters check inspection status. Ticketed even while parked.' },
                    mobile:       { code:'VTL 1225-d', name:'Handheld Mobile Device Use', category:'Mobile', baseFine:100, stateAdd:93, localCompounding:{'New York City':100,Buffalo:50,Albany:40}, vehicleModifiers:{'two-wheeler':1.0,'four-wheeler':1.0,'commercial':1.5}, explanation:'Using portable device while driving.', clause:'VTL Section 1225-d.', warning:'5 points on license. School zone: doubled. Commercial drivers face CDL jeopardy.' },
                    parking:      { code:'NYC Admin Code', name:'Illegal Parking / Meter Violation', category:'Parking', baseFine:65, stateAdd:0, localCompounding:{'New York City':115,Buffalo:40,Albany:30}, vehicleModifiers:{'two-wheeler':0.5,'four-wheeler':1.0,'commercial':1.5}, explanation:'Parking at expired meter or in prohibited zone.', clause:'NYC Traffic Rules Section 4-08.', warning:'NYC: Most expensive parking fines in USA. Boot and tow: $185+ release fee.' }
                }
            }
        }
    },

    // ── UNITED KINGDOM ────────────────────────────────────────────────────
    GBR: {
        currency: '£', currencyCode: 'GBP',
        legalFramework: 'Road Traffic Act 1988 + Highway Code',
        states: {
            ENG: {
                name: 'England', cities: ['London', 'Manchester', 'Birmingham'],
                stateAddition: 'England & Wales Fixed Penalty Notice Schedule',
                violations: {
                    speeding:     { code:'RTA §89', name:'Speeding (Fixed Penalty)', category:'Speed', baseFine:100, stateAdd:0, localCompounding:{London:0,Manchester:0,Birmingham:0}, vehicleModifiers:{'two-wheeler':1.0,'four-wheeler':1.0,'commercial':1.5}, explanation:'Driving above posted speed limits.', clause:'Road Traffic Act 1988, Section 89. Fixed Penalty Notice (FPN).', warning:'3 points added to licence. Court referral for serious offences (up to £1,000 fine / £2,500 on motorway).' },
                    safety:       { code:'RTA §14', name:'No Seatbelt', category:'Safety', baseFine:100, stateAdd:0, localCompounding:{London:0,Manchester:0,Birmingham:0}, vehicleModifiers:{'two-wheeler':0.0,'four-wheeler':1.0,'commercial':1.0}, explanation:'Driving without wearing a seatbelt.', clause:'Road Traffic Act 1988, Section 14.', warning:'No endorsement on licence. Motorcyclists must wear approved helmet (RTA §16).' },
                    license:      { code:'RTA §87', name:'Driving Without Valid Licence', category:'Documents', baseFine:200, stateAdd:0, localCompounding:{London:0,Manchester:0,Birmingham:0}, vehicleModifiers:{'two-wheeler':1.0,'four-wheeler':1.0,'commercial':1.5}, explanation:'Driving without a valid DVLA driving licence.', clause:'Road Traffic Act 1988, Section 87.', warning:'Up to 6 penalty points and court discretionary fine (no upper limit).' },
                    substances:   { code:'RTA §5', name:'Drink Driving (BAC >80mg/100ml)', category:'Substances', baseFine:2500, stateAdd:0, localCompounding:{London:0,Manchester:0,Birmingham:0}, vehicleModifiers:{'two-wheeler':1.0,'four-wheeler':1.0,'commercial':1.0}, explanation:'Driving with excess alcohol (England/Wales limit: 80mg/100ml).', clause:'Road Traffic Act 1988, Section 5.', warning:'Mandatory disqualification 12+ months, up to 6 months prison, unlimited fine.' },
                    environmental:{ code:'RTA §42', name:'Defective Vehicle / Emissions Failure', category:'Environmental', baseFine:100, stateAdd:0, localCompounding:{London:160,Manchester:0,Birmingham:0}, vehicleModifiers:{'two-wheeler':0.5,'four-wheeler':1.0,'commercial':2.0}, explanation:'Vehicle failing emissions or roadworthiness standards.', clause:'Road Traffic Act 1988, Section 42. London ULEZ: £12.50/day charge.', warning:'London ULEZ (Ultra Low Emission Zone): non-compliant vehicles fined £180 daily.' },
                    mobile:       { code:'RTA §41D', name:'Using Handheld Mobile Phone', category:'Mobile', baseFine:200, stateAdd:0, localCompounding:{London:0,Manchester:0,Birmingham:0}, vehicleModifiers:{'two-wheeler':1.0,'four-wheeler':1.0,'commercial':1.5}, explanation:'Using handheld phone while driving.', clause:'Road Traffic Act 1988, Section 41D. Updated 2022.', warning:'6 penalty points. New drivers lose licence at 6 points. Court: up to £1,000 fine.' },
                    parking:      { code:'RTRA §47', name:'Parking Contravention', category:'Parking', baseFine:70, stateAdd:0, localCompounding:{London:130,Manchester:70,Birmingham:70}, vehicleModifiers:{'two-wheeler':0.5,'four-wheeler':1.0,'commercial':1.5}, explanation:'Parking in restricted or prohibited areas.', clause:'Road Traffic Regulation Act 1984, Section 47.', warning:'London: PCN can be £130. Early payment discount of 50% within 14 days.' }
                }
            },
            SCO: {
                name: 'Scotland', cities: ['Edinburgh', 'Glasgow', 'Aberdeen'],
                stateAddition: 'Scotland Road Traffic Penalties',
                violations: {
                    speeding:     { code:'RTA §89', name:'Speeding', category:'Speed', baseFine:100, stateAdd:0, localCompounding:{Edinburgh:0,Glasgow:0,Aberdeen:0}, vehicleModifiers:{'two-wheeler':1.0,'four-wheeler':1.0,'commercial':1.5}, explanation:'Exceeding speed limits.', clause:'Road Traffic Act 1988, Section 89.', warning:'Scotland BAC limit is stricter: 50mg/100ml vs England 80mg/100ml.' },
                    safety:       { code:'RTA §14', name:'No Seatbelt', category:'Safety', baseFine:100, stateAdd:0, localCompounding:{Edinburgh:0,Glasgow:0,Aberdeen:0}, vehicleModifiers:{'two-wheeler':0.0,'four-wheeler':1.0,'commercial':1.0}, explanation:'No seatbelt.', clause:'Road Traffic Act 1988, Section 14.', warning:'Children under 12 in incorrect seats: driver fined.' },
                    license:      { code:'RTA §87', name:'Driving Without Licence', category:'Documents', baseFine:200, stateAdd:0, localCompounding:{Edinburgh:0,Glasgow:0,Aberdeen:0}, vehicleModifiers:{'two-wheeler':1.0,'four-wheeler':1.0,'commercial':1.5}, explanation:'Driving without valid licence in Scotland.', clause:'Road Traffic Act 1988, Section 87.', warning:'Scottish courts can impose unlimited fines. Up to 6 penalty points.' },
                    substances:   { code:'RTA §5', name:'Drink Driving (BAC >50mg/100ml)', category:'Substances', baseFine:2500, stateAdd:0, localCompounding:{Edinburgh:0,Glasgow:0,Aberdeen:0}, vehicleModifiers:{'two-wheeler':1.0,'four-wheeler':1.0,'commercial':1.0}, explanation:'Scotland has stricter 50mg/100ml BAC limit (vs 80mg in England).', clause:'Road Traffic Act 1988, Section 5 as applied in Scotland.', warning:'Stricter limit than England. Even 2 units of alcohol may exceed 50mg limit.' },
                    environmental:{ code:'RTA §42', name:'Defective Vehicle', category:'Environmental', baseFine:100, stateAdd:0, localCompounding:{Edinburgh:0,Glasgow:0,Aberdeen:0}, vehicleModifiers:{'two-wheeler':0.5,'four-wheeler':1.0,'commercial':2.0}, explanation:'Vehicle emissions or safety defect.', clause:'Road Traffic Act 1988, Section 42.', warning:'Edinburgh LEZ (Low Emission Zone) launched 2024. Non-compliant: £60 first offence.' },
                    mobile:       { code:'RTA §41D', name:'Handheld Phone Use', category:'Mobile', baseFine:200, stateAdd:0, localCompounding:{Edinburgh:0,Glasgow:0,Aberdeen:0}, vehicleModifiers:{'two-wheeler':1.0,'four-wheeler':1.0,'commercial':1.5}, explanation:'Mobile phone while driving.', clause:'Road Traffic Act 1988, Section 41D.', warning:'6 penalty points and £200 fine. New drivers lose licence automatically at 6 points.' },
                    parking:      { code:'RTRA §47', name:'Parking Contravention', category:'Parking', baseFine:60, stateAdd:0, localCompounding:{Edinburgh:60,Glasgow:60,Aberdeen:50}, vehicleModifiers:{'two-wheeler':0.5,'four-wheeler':1.0,'commercial':1.5}, explanation:'Illegal parking.', clause:'Road Traffic Regulation Act 1984.', warning:'50% discount for early payment within 14 days.' }
                }
            }
        }
    },

    // ── AUSTRALIA ─────────────────────────────────────────────────────────
    AUS: {
        currency: 'A$', currencyCode: 'AUD',
        legalFramework: 'Road Rules 2014 (National) + State Road Transport Acts',
        states: {
            NSW: {
                name: 'New South Wales', cities: ['Sydney', 'Newcastle', 'Wollongong'],
                stateAddition: 'NSW Road Rules & Penalty Notice Schedule',
                violations: {
                    speeding:     { code:'NSWRR Rule 20', name:'Speeding (1-10 km/h over)', category:'Speed', baseFine:122, stateAdd:0, localCompounding:{Sydney:0,Newcastle:0,Wollongong:0}, vehicleModifiers:{'two-wheeler':1.0,'four-wheeler':1.0,'commercial':1.5}, explanation:'Driving above posted speed limit.', clause:'NSW Road Rules 2014, Rule 20.', warning:'1 demerit point. Exceed by 45+ km/h: licence suspended on spot.' },
                    safety:       { code:'NSWRR Rule 265', name:'No Seatbelt / No Helmet', category:'Safety', baseFine:387, stateAdd:0, localCompounding:{Sydney:0,Newcastle:0,Wollongong:0}, vehicleModifiers:{'two-wheeler':1.0,'four-wheeler':1.0,'commercial':1.0}, explanation:'Not wearing seatbelt or approved motorcycle helmet.', clause:'NSW Road Rules 2014, Rules 264-265.', warning:'3 demerit points. Children unrestrained: driver liable.' },
                    license:      { code:'NSWRTA §53', name:'Drive While Unlicensed', category:'Documents', baseFine:2200, stateAdd:0, localCompounding:{Sydney:0,Newcastle:0,Wollongong:0}, vehicleModifiers:{'two-wheeler':1.0,'four-wheeler':1.0,'commercial':1.5}, explanation:'Driving without a current NSW licence.', clause:'NSW Road Transport Act 2013, Section 53.', warning:'Court-imposed fine up to $2,200. Vehicle may be impounded.' },
                    substances:   { code:'NSWRTA §110', name:'PCA (BAC ≥ 0.05%)', category:'Substances', baseFine:1100, stateAdd:0, localCompounding:{Sydney:0,Newcastle:0,Wollongong:0}, vehicleModifiers:{'two-wheeler':1.0,'four-wheeler':1.0,'commercial':1.0}, explanation:'Prescribed concentration of alcohol offence.', clause:'NSW Road Transport Act 2013, Section 110. Limit 0.05% general, 0.02% provisional.', warning:'First offence: 3 months suspension + fine. Zero tolerance for drug use.' },
                    environmental:{ code:'POEO Act', name:'Excessive Vehicle Emissions', category:'Environmental', baseFine:750, stateAdd:0, localCompounding:{Sydney:0,Newcastle:0,Wollongong:0}, vehicleModifiers:{'two-wheeler':0.5,'four-wheeler':1.0,'commercial':2.0}, explanation:'Emitting excessive smoke or visible emissions.', clause:'Protection of the Environment Operations Act 1997.', warning:'Annual vehicle inspection required. NSW Pink Slip must be passed.' },
                    mobile:       { code:'NSWRR Rule 300', name:'Using Mobile Phone While Driving', category:'Mobile', baseFine:387, stateAdd:0, localCompounding:{Sydney:0,Newcastle:0,Wollongong:0}, vehicleModifiers:{'two-wheeler':1.0,'four-wheeler':1.0,'commercial':1.5}, explanation:'Handheld phone use while driving.', clause:'NSW Road Rules 2014, Rule 300.', warning:'5 demerit points (double in school zones). AI cameras detect mobile use.' },
                    parking:      { code:'NSWRR Rule 189', name:'Illegal Parking', category:'Parking', baseFine:263, stateAdd:0, localCompounding:{Sydney:110,Newcastle:70,Wollongong:60}, vehicleModifiers:{'two-wheeler':0.5,'four-wheeler':1.0,'commercial':1.5}, explanation:'Parking in restricted zones or at expired meters.', clause:'NSW Road Rules 2014, Rule 189.', warning:'Sydney CBD: Clearway violations tow immediately. Council ranger patrols.' }
                }
            },
            VIC: {
                name: 'Victoria', cities: ['Melbourne', 'Geelong', 'Ballarat'],
                stateAddition: 'Victoria Road Safety Act Penalties',
                violations: {
                    speeding:     { code:'RSA §64', name:'Speeding (1-9 km/h over)', category:'Speed', baseFine:233, stateAdd:0, localCompounding:{Melbourne:0,Geelong:0,Ballarat:0}, vehicleModifiers:{'two-wheeler':1.0,'four-wheeler':1.0,'commercial':1.5}, explanation:'Exceeding speed limit.', clause:'Road Safety Act 1986, Section 64.', warning:'1 demerit point. Victoria: Speed camera revenue ~$1.3 billion/year.' },
                    safety:       { code:'RSA §67', name:'No Seatbelt / Helmet', category:'Safety', baseFine:368, stateAdd:0, localCompounding:{Melbourne:0,Geelong:0,Ballarat:0}, vehicleModifiers:{'two-wheeler':1.0,'four-wheeler':1.0,'commercial':1.0}, explanation:'No restraint or helmet.', clause:'Road Safety Act 1986, Section 67.', warning:'3 demerit points. Children not restrained: parent/guardian fined.' },
                    license:      { code:'RSA §18', name:'Drive Without Licence', category:'Documents', baseFine:802, stateAdd:0, localCompounding:{Melbourne:0,Geelong:0,Ballarat:0}, vehicleModifiers:{'two-wheeler':1.0,'four-wheeler':1.0,'commercial':1.5}, explanation:'Driving without valid Victorian licence.', clause:'Road Safety Act 1986, Section 18.', warning:'Court can impose higher penalty. 3 demerit points.' },
                    substances:   { code:'RSA §49', name:'Drink Driving (BAC ≥ 0.05%)', category:'Substances', baseFine:893, stateAdd:0, localCompounding:{Melbourne:0,Geelong:0,Ballarat:0}, vehicleModifiers:{'two-wheeler':1.0,'four-wheeler':1.0,'commercial':1.0}, explanation:'Exceeding prescribed alcohol concentration.', clause:'Road Safety Act 1986, Section 49. Limit: 0.05% general, 0.00% P-platers.', warning:'Zero alcohol limit for learner and probationary drivers.' },
                    environmental:{ code:'EPAA', name:'Vehicle Emissions Violation', category:'Environmental', baseFine:330, stateAdd:0, localCompounding:{Melbourne:0,Geelong:0,Ballarat:0}, vehicleModifiers:{'two-wheeler':0.5,'four-wheeler':1.0,'commercial':2.0}, explanation:'Excessive exhaust emissions.', clause:'Environment Protection Act 2017.', warning:'VEDA (Vehicle Emissions Detection Australia) roadside testing active.' },
                    mobile:       { code:'RSA §65B', name:'Mobile Phone Use', category:'Mobile', baseFine:533, stateAdd:0, localCompounding:{Melbourne:0,Geelong:0,Ballarat:0}, vehicleModifiers:{'two-wheeler':1.0,'four-wheeler':1.0,'commercial':1.5}, explanation:'Using mobile phone while driving in Victoria.', clause:'Road Safety Act 1986, Section 65B.', warning:'4 demerit points. Victoria uses mobile-phone detection cameras.' },
                    parking:      { code:'Local Government', name:'Parking Infringement', category:'Parking', baseFine:117, stateAdd:0, localCompounding:{Melbourne:124,Geelong:91,Ballarat:78}, vehicleModifiers:{'two-wheeler':0.5,'four-wheeler':1.0,'commercial':1.5}, explanation:'Illegal parking or meter violation.', clause:'Road Safety Act 1986 + Local Government parking regulations.', warning:'Melbourne CBD: Clearway rules strictly enforced. Towing fee: ~$300.' }
                }
            }
        }
    },

    // ── SINGAPORE ─────────────────────────────────────────────────────────
    SGP: {
        currency: 'S$', currencyCode: 'SGD',
        legalFramework: 'Road Traffic Act (Cap. 276) + Traffic Police Compounding Framework',
        states: {
            SG: {
                name: 'Singapore', cities: ['Central Region', 'West Region', 'East Region'],
                stateAddition: 'Traffic Police Compounding Scheme',
                violations: {
                    speeding:     { code:'RTA §63', name:'Speeding (1-20 km/h over)', category:'Speed', baseFine:150, stateAdd:0, localCompounding:{'Central Region':0,'West Region':0,'East Region':0}, vehicleModifiers:{'two-wheeler':1.0,'four-wheeler':1.0,'commercial':1.5}, explanation:'Exceeding posted speed limits.', clause:'Road Traffic Act Cap. 276, Section 63.', warning:'4-8 demerit points. Singapore operates VICOM speed camera network island-wide.' },
                    safety:       { code:'RTA §120B', name:'No Seatbelt', category:'Safety', baseFine:120, stateAdd:0, localCompounding:{'Central Region':0,'West Region':0,'East Region':0}, vehicleModifiers:{'two-wheeler':0.0,'four-wheeler':1.0,'commercial':1.0}, explanation:'Failure to wear seatbelt.', clause:'Road Traffic Act, Section 120B.', warning:'Motorcyclists must wear approved helmets. Pillion passenger also required.' },
                    license:      { code:'RTA §35', name:'Driving Without Licence', category:'Documents', baseFine:800, stateAdd:0, localCompounding:{'Central Region':0,'West Region':0,'East Region':0}, vehicleModifiers:{'two-wheeler':1.0,'four-wheeler':1.0,'commercial':1.5}, explanation:'Driving without a valid Singapore driving licence.', clause:'Road Traffic Act, Section 35.', warning:'Court conviction: fine up to $1,000 or 3 months imprisonment.' },
                    substances:   { code:'RTA §67', name:'Drink Driving (BAC >80mg)', category:'Substances', baseFine:2000, stateAdd:0, localCompounding:{'Central Region':0,'West Region':0,'East Region':0}, vehicleModifiers:{'two-wheeler':1.0,'four-wheeler':1.0,'commercial':1.0}, explanation:'Driving with excess alcohol (Singapore: 80mg/100ml blood).', clause:'Road Traffic Act, Section 67.', warning:'First offence: up to $5,000 fine + 12 months suspension. Court mandatory.' },
                    environmental:{ code:'EPMA §15', name:'Excessive Vehicle Smoke', category:'Environmental', baseFine:200, stateAdd:0, localCompounding:{'Central Region':0,'West Region':0,'East Region':0}, vehicleModifiers:{'two-wheeler':0.5,'four-wheeler':1.0,'commercial':2.0}, explanation:'Vehicle discharging visible smoke.', clause:'Environmental Protection & Management Act, Section 15.', warning:'NEA (National Environment Agency) actively enforces. Annual vehicle inspection mandatory.' },
                    mobile:       { code:'RTA §65B', name:'Mobile Phone While Driving', category:'Mobile', baseFine:200, stateAdd:0, localCompounding:{'Central Region':0,'West Region':0,'East Region':0}, vehicleModifiers:{'two-wheeler':1.0,'four-wheeler':1.0,'commercial':1.5}, explanation:'Using handheld phone while driving.', clause:'Road Traffic Act, Section 65B.', warning:'6 demerit points. Repeat offender: court prosecution and $1,000+ fine.' },
                    parking:      { code:'PTFA §15', name:'Parking in Prohibited Zone', category:'Parking', baseFine:70, stateAdd:0, localCompounding:{'Central Region':120,'West Region':70,'East Region':70}, vehicleModifiers:{'two-wheeler':0.5,'four-wheeler':1.0,'commercial':1.5}, explanation:'Parking contravention under Parking Places Act.', clause:'Parking Places Act (Cap. 214), Section 15.', warning:'ERP (Electronic Road Pricing) also charges for road usage in central zones.' }
                }
            }
        }
    },

    // ── UAE ────────────────────────────────────────────────────────────────
    ARE: {
        currency: 'AED', currencyCode: 'AED',
        legalFramework: 'Federal Traffic Law No. 21 of 1995 (Amended)',
        states: {
            DXB: {
                name: 'Dubai', cities: ['Downtown Dubai', 'Deira', 'Dubai Marina'],
                stateAddition: 'RTA Dubai Black Points & Fines Schedule',
                violations: {
                    speeding:     { code:'FTL Art.49', name:'Speeding (20-30 km/h over)', category:'Speed', baseFine:700, stateAdd:0, localCompounding:{'Downtown Dubai':0,Deira:0,'Dubai Marina':0}, vehicleModifiers:{'two-wheeler':1.0,'four-wheeler':1.0,'commercial':1.5}, explanation:'Exceeding speed limits on Dubai roads.', clause:'Federal Traffic Law No. 21/1995, Article 49.', warning:'4 black points. Speed tolerance: 20 km/h above limit on most roads. SALIK cameras operate 24/7.' },
                    safety:       { code:'FTL Art.54', name:'No Seatbelt', category:'Safety', baseFine:400, stateAdd:0, localCompounding:{'Downtown Dubai':0,Deira:0,'Dubai Marina':0}, vehicleModifiers:{'two-wheeler':0.0,'four-wheeler':1.0,'commercial':1.0}, explanation:'Not wearing seatbelt while driving.', clause:'Federal Traffic Law, Article 54.', warning:'4 black points per unbuckled passenger. Motorcycle helmet mandatory.' },
                    license:      { code:'FTL Art.46', name:'Driving Without Licence', category:'Documents', baseFine:3000, stateAdd:0, localCompounding:{'Downtown Dubai':0,Deira:0,'Dubai Marina':0}, vehicleModifiers:{'two-wheeler':1.0,'four-wheeler':1.0,'commercial':1.5}, explanation:'Operating vehicle without valid UAE licence.', clause:'Federal Traffic Law, Article 46.', warning:'Vehicle impounded 30 days. Tourist with valid home-country licence exempt for 90 days.' },
                    substances:   { code:'FTL Art.49B', name:'Drink/Drug Driving', category:'Substances', baseFine:20000, stateAdd:0, localCompounding:{'Downtown Dubai':0,Deira:0,'Dubai Marina':0}, vehicleModifiers:{'two-wheeler':1.0,'four-wheeler':1.0,'commercial':1.0}, explanation:'UAE is zero-tolerance: any alcohol in blood while driving is illegal.', clause:'Federal Traffic Law + UAE Penal Code. Zero BAC tolerance.', warning:'UAE zero tolerance: any BAC results in arrest. Imprisonment possible. Deportation for expats.' },
                    environmental:{ code:'FTL Art.55', name:'Excessive Vehicle Smoke', category:'Environmental', baseFine:500, stateAdd:0, localCompounding:{'Downtown Dubai':0,Deira:0,'Dubai Marina':0}, vehicleModifiers:{'two-wheeler':0.5,'four-wheeler':1.0,'commercial':2.0}, explanation:'Vehicle emitting excessive smoke.', clause:'Federal Traffic Law, Article 55.', warning:'Annual Tasjeel vehicle inspection mandatory. Failure = vehicle not licensed.' },
                    mobile:       { code:'FTL Art.49C', name:'Using Mobile While Driving', category:'Mobile', baseFine:800, stateAdd:0, localCompounding:{'Downtown Dubai':0,Deira:0,'Dubai Marina':0}, vehicleModifiers:{'two-wheeler':1.0,'four-wheeler':1.0,'commercial':1.5}, explanation:'Using handheld mobile phone while driving.', clause:'Federal Traffic Law, Article 49C.', warning:'4 black points. Smart cameras deployed across Dubai detect phone use.' },
                    parking:      { code:'FTL Art.52', name:'Illegal Parking', category:'Parking', baseFine:500, stateAdd:0, localCompounding:{'Downtown Dubai':200,Deira:100,'Dubai Marina':150}, vehicleModifiers:{'two-wheeler':0.5,'four-wheeler':1.0,'commercial':1.5}, explanation:'Parking in prohibited or paid zones without payment.', clause:'Federal Traffic Law, Article 52 + RTA Dubai parking regulations.', warning:'Mawaqif (paid parking) zones operate 8am-10pm. Smart meters activated citywide.' }
                }
            },
            AUH: {
                name: 'Abu Dhabi', cities: ['Abu Dhabi City', 'Al Ain', 'Khalifa City'],
                stateAddition: 'Abu Dhabi Integrated Transport Centre (ITC) Schedule',
                violations: {
                    speeding:     { code:'FTL Art.49', name:'Speeding', category:'Speed', baseFine:700, stateAdd:0, localCompounding:{'Abu Dhabi City':0,'Al Ain':0,'Khalifa City':0}, vehicleModifiers:{'two-wheeler':1.0,'four-wheeler':1.0,'commercial':1.5}, explanation:'Exceeding speed limits.', clause:'Federal Traffic Law No. 21/1995, Article 49.', warning:'Abu Dhabi operates RAQIB automated traffic enforcement. Fines issued electronically.' },
                    safety:       { code:'FTL Art.54', name:'No Seatbelt', category:'Safety', baseFine:400, stateAdd:0, localCompounding:{'Abu Dhabi City':0,'Al Ain':0,'Khalifa City':0}, vehicleModifiers:{'two-wheeler':0.0,'four-wheeler':1.0,'commercial':1.0}, explanation:'No seatbelt.', clause:'Federal Traffic Law, Article 54.', warning:'Children under 4 must use approved child seat.' },
                    license:      { code:'FTL Art.46', name:'No Valid Licence', category:'Documents', baseFine:3000, stateAdd:0, localCompounding:{'Abu Dhabi City':0,'Al Ain':0,'Khalifa City':0}, vehicleModifiers:{'two-wheeler':1.0,'four-wheeler':1.0,'commercial':1.5}, explanation:'No valid UAE driving licence.', clause:'Federal Traffic Law, Article 46.', warning:'Vehicle impounded up to 30 days.' },
                    substances:   { code:'FTL Art.49B', name:'Drink/Drug Driving', category:'Substances', baseFine:20000, stateAdd:0, localCompounding:{'Abu Dhabi City':0,'Al Ain':0,'Khalifa City':0}, vehicleModifiers:{'two-wheeler':1.0,'four-wheeler':1.0,'commercial':1.0}, explanation:'Zero BAC tolerance in UAE.', clause:'Federal Traffic Law + UAE Penal Code.', warning:'Zero tolerance: any alcohol = criminal charge. Expats face deportation.' },
                    environmental:{ code:'FTL Art.55', name:'Excessive Smoke', category:'Environmental', baseFine:500, stateAdd:0, localCompounding:{'Abu Dhabi City':0,'Al Ain':0,'Khalifa City':0}, vehicleModifiers:{'two-wheeler':0.5,'four-wheeler':1.0,'commercial':2.0}, explanation:'Excessive vehicle emissions.', clause:'Federal Traffic Law, Article 55.', warning:'Mandatory Abu Dhabi annual vehicle inspection via ADNOC stations.' },
                    mobile:       { code:'FTL Art.49C', name:'Mobile Phone Use', category:'Mobile', baseFine:800, stateAdd:0, localCompounding:{'Abu Dhabi City':0,'Al Ain':0,'Khalifa City':0}, vehicleModifiers:{'two-wheeler':1.0,'four-wheeler':1.0,'commercial':1.5}, explanation:'Handheld mobile while driving.', clause:'Federal Traffic Law, Article 49C.', warning:'4 black points. Abu Dhabi CCTV coverage nearly 100% on major roads.' },
                    parking:      { code:'FTL Art.52', name:'Illegal Parking', category:'Parking', baseFine:400, stateAdd:0, localCompounding:{'Abu Dhabi City':100,'Al Ain':50,'Khalifa City':50}, vehicleModifiers:{'two-wheeler':0.5,'four-wheeler':1.0,'commercial':1.5}, explanation:'Parking in prohibited zones.', clause:'Federal Traffic Law, Article 52.', warning:'Mawaqif (Abu Dhabi parking authority) enforces paid parking zones.' }
                }
            }
        }
    },
    NPL: {
        currency: 'रू', currencyCode: 'NPR',
        legalFramework: 'Motor Vehicle and Transport Management Act 2049',
        states: {
            BAG: {
                name: 'Bagmati (Kathmandu)', cities: ['Kathmandu', 'Lalitpur'],
                stateAddition: 'Bagmati Province Traffic Rules & Fines',
                violations: {
                    speeding:     { code:'MVTMA §164', name:'Over Speeding', category:'Speed', baseFine:500, stateAdd:500, localCompounding:{Kathmandu:500,Lalitpur:500}, vehicleModifiers:{'two-wheeler':1.0,'four-wheeler':1.0,'commercial':1.5}, explanation:'Exceeding the designated speed limits.', clause:'Section 164 of the Motor Vehicle Act.', warning:'Repeat offenders face suspension of license up to 6 months.' },
                    safety:       { code:'MVTMA §164(b)', name:'No Seatbelt / No Helmet', category:'Safety', baseFine:500, stateAdd:0, localCompounding:{Kathmandu:500,Lalitpur:500}, vehicleModifiers:{'two-wheeler':1.0,'four-wheeler':1.0,'commercial':1.0}, explanation:'Failing to wear seatbelt or motorcycle helmet.', clause:'MVTMA safety regulations.', warning:'Strict check for helmets in Kathmandu.' },
                    license:      { code:'MVTMA §160', name:'Driving Without License', category:'Documents', baseFine:1000, stateAdd:500, localCompounding:{Kathmandu:500,Lalitpur:500}, vehicleModifiers:{'two-wheeler':1.0,'four-wheeler':1.0,'commercial':1.5}, explanation:'Operating a vehicle without a valid driving license.', clause:'Section 160 of MVTMA.', warning:'Vehicle can be impounded immediately.' },
                    substances:   { code:'MVTMA §143', name:'Drunk Driving (MaPaSe)', category:'Substances', baseFine:1000, stateAdd:1000, localCompounding:{Kathmandu:1000,Lalitpur:1000}, vehicleModifiers:{'two-wheeler':1.0,'four-wheeler':1.0,'commercial':1.0}, explanation:'Driving under influence of alcohol.', clause:'Section 143 of MVTMA. Zero BAC tolerance.', warning:'Mandatory traffic safety class attendance and 1000 NPR fine.' },
                    environmental:{ code:'MVTMA §112', name:'High Emissions', category:'Environmental', baseFine:1000, stateAdd:0, localCompounding:{Kathmandu:500,Lalitpur:500}, vehicleModifiers:{'two-wheeler':0.5,'four-wheeler':1.0,'commercial':1.5}, explanation:'Driving vehicle failing emission test.', clause:'National Emission Standards of Nepal.', warning:'Banned from entering Kathmandu commercial zones without Green Sticker.' },
                    mobile:       { code:'MVTMA §164(d)', name:'Using Mobile While Driving', category:'Mobile', baseFine:500, stateAdd:500, localCompounding:{Kathmandu:500,Lalitpur:500}, vehicleModifiers:{'two-wheeler':1.0,'four-wheeler':1.0,'commercial':1.5}, explanation:'Handheld phone usage while driving.', clause:'Section 164 of MVTMA.', warning:'No Bluetooth device usage permitted by traffic police.' },
                    parking:      { code:'MVTMA §122', name:'No Parking Zone Violation', category:'Parking', baseFine:500, stateAdd:0, localCompounding:{Kathmandu:1000,Lalitpur:500}, vehicleModifiers:{'two-wheeler':0.5,'four-wheeler':1.0,'commercial':1.5}, explanation:'Parking in restricted areas.', clause:'MVTMA Parking Rules.', warning:'Towing charges and lock removal charges apply additionally.' }
                }
            }
        }
    },
    BTN: {
        currency: 'Nu.', currencyCode: 'BTN',
        legalFramework: 'Road Safety and Transport Act 1999',
        states: {
            THI: {
                name: 'Thimphu', cities: ['Thimphu City', 'Paro Town'],
                stateAddition: 'Thimphu Traffic Regulations',
                violations: {
                    speeding:     { code:'RSTA §76', name:'Over Speeding', category:'Speed', baseFine:600, stateAdd:400, localCompounding:{'Thimphu City':500,'Paro Town':500}, vehicleModifiers:{'two-wheeler':1.0,'four-wheeler':1.0,'commercial':1.5}, explanation:'Exceeding speed limits.', clause:'Road Safety and Transport Act, Section 76.', warning:'License suspended on 3rd speed offense.' },
                    safety:       { code:'RSTA §82', name:'No Seatbelt / No Helmet', category:'Safety', baseFine:500, stateAdd:0, localCompounding:{'Thimphu City':500,'Paro Town':500}, vehicleModifiers:{'two-wheeler':1.0,'four-wheeler':1.0,'commercial':1.0}, explanation:'Riding without helmet or seatbelt.', clause:'RSTA safety directives.', warning:'Strict helmet rule applies to pillion rider.' },
                    license:      { code:'RSTA §45', name:'Driving Without License', category:'Documents', baseFine:1500, stateAdd:500, localCompounding:{'Thimphu City':500,'Paro Town':500}, vehicleModifiers:{'two-wheeler':1.0,'four-wheeler':1.0,'commercial':1.5}, explanation:'Operating vehicle without holding a valid license.', clause:'RSTA Section 45.', warning:'Owner letting unlicensed person drive will face same fine.' },
                    substances:   { code:'RSTA §91', name:'Drunk Driving', category:'Substances', baseFine:2000, stateAdd:1000, localCompounding:{'Thimphu City':1000,'Paro Town':1000}, vehicleModifiers:{'two-wheeler':1.0,'four-wheeler':1.0,'commercial':1.0}, explanation:'Driving under influence of alcohol.', clause:'RSTA Section 91. Limit: 0.08% BAC.', warning:'Repeat offender: criminal conviction and permanent license cancellation.' },
                    environmental:{ code:'RSTA §105', name:'Emissions/Smoke Violation', category:'Environmental', baseFine:1000, stateAdd:0, localCompounding:{'Thimphu City':500,'Paro Town':500}, vehicleModifiers:{'two-wheeler':0.5,'four-wheeler':1.0,'commercial':1.5}, explanation:'Exceeding pollution standards.', clause:'RSTA Environmental checks.', warning:'Emission test required every 6 months.' },
                    mobile:       { code:'RSTA §83', name:'Mobile Phone Usage', category:'Mobile', baseFine:1000, stateAdd:0, localCompounding:{'Thimphu City':500,'Paro Town':500}, vehicleModifiers:{'two-wheeler':1.0,'four-wheeler':1.0,'commercial':1.5}, explanation:'Talking/texting on mobile phone.', clause:'RSTA safety rules.', warning:'Hands-free device usage also checked.' },
                    parking:      { code:'RSTA §121', name:'Illegal Parking', category:'Parking', baseFine:500, stateAdd:0, localCompounding:{'Thimphu City':1000,'Paro Town':500}, vehicleModifiers:{'two-wheeler':0.5,'four-wheeler':1.0,'commercial':1.5}, explanation:'Parking in non-designated spots.', clause:'RSTA Parking guidelines.', warning:'Clamping charges apply. Obstruction towing is very swift.' }
                }
            }
        }
    }
};

const travelRules = {
    IND: {
        documents: ['Driving License', 'Registration Certificate (RC Book)', 'Motor Insurance Policy', 'Pollution Under Control (PUC) Certificate'],
        emergency: { police: '112', ambulance: '108', roadside: '1033 (National Highways)' },
        helmetRule: 'Mandatory for driver and pillion rider (ISI certified helmets only).',
        seatbeltRule: 'Mandatory for driver and front seat passengers. Heavily enforced in metros.',
        mobileRule: 'Handheld mobile usage strictly prohibited. Hands-free allowed for navigation only.',
        states: {
            KA: {
                speedLimit: '80 km/h (Highways), 50 km/h (Urban)',
                tips: [
                    'Ensure digital documents are available on DigiLocker or mParivahan.',
                    'Bengaluru has strict parking enforcement with high towing charges.',
                    'Check for one-way street signs in Bengaluru city center.'
                ],
                enforcement: 'CCTV speed radars and automated e-challans active on major flyovers.'
            },
            MH: {
                speedLimit: '100 km/h (Expressways), 50-60 km/h (Urban)',
                tips: [
                    'Co-passenger seatbelt is actively enforced in Mumbai.',
                    'Keep vehicle documents handy at border checkposts.',
                    'Speed limits on Mumbai-Pune Expressway are monitored via cameras.'
                ],
                enforcement: 'Inter-city speed cameras and active breathalyzer checks at night.'
            },
            DL: {
                speedLimit: '70 km/h (Highways), 50 km/h (Urban)',
                tips: [
                    'Extremely strict enforcement of PUC certificates with heavy ₹10,000 fines.',
                    'Observe speed limits carefully as speed-detection radar cameras are ubiquitous.',
                    'Certain older diesel (>10 years) and petrol (>15 years) vehicles are banned.'
                ],
                enforcement: 'Automated speed camera networks sending SMS challans instantly.'
            },
            TN: {
                speedLimit: '80 km/h (Highways), 50 km/h (Urban)',
                tips: [
                    'Strict enforcement of helmet rules for both rider and pillion.',
                    'DigiLocker documents are widely accepted by Tamil Nadu traffic police.',
                    'Watch out for high pedestrian traffic in city market areas.'
                ],
                enforcement: 'Manual checking at junctions and automated cameras near Chennai city limits.'
            },
            KL: {
                speedLimit: '70 km/h (Highways), 50 km/h (Urban)',
                tips: [
                    'Kerala is highly equipped with AI enforcement cameras checking for seatbelts and helmets.',
                    'Speed limits on highway stretches change frequently; observe signboards.',
                    'Carry physical documents or validated mParivahan copies.'
                ],
                enforcement: 'Ubiquitous AI-enabled traffic violation cameras with automatic billing.'
            }
        }
    },
    USA: {
        documents: ['Driver\'s License (with International Driving Permit if tourist)', 'Vehicle Registration', 'Proof of Auto Insurance'],
        emergency: { police: '911', ambulance: '911', roadside: '1-800-824-7272 (AAA)' },
        helmetRule: 'Mandatory in California; riders over 21 exempt in Texas with proof of insurance/course.',
        seatbeltRule: 'Mandatory for all occupants in almost all states. California has strict passenger laws.',
        mobileRule: 'Handheld cell phone usage is illegal in NY and CA. Texas bans texting while driving.',
        states: {
            CA: {
                speedLimit: '65-70 mph (Freeways), 25 mph (Residential)',
                tips: [
                    'Turning right on red is allowed after a complete stop (unless sign says otherwise).',
                    'HOV (Carpool) lanes require 2 or more occupants.',
                    'Strict enforcement of hands-free mobile phone laws.'
                ],
                enforcement: 'California Highway Patrol (CHP) radar and laser enforcement.'
            },
            TX: {
                speedLimit: '75-85 mph (Highways), 30 mph (Urban)',
                tips: [
                    'State highways have some of the highest speed limits in the country (up to 85 mph on SH 130).',
                    'DUI penalties are severe with immediate license suspension.',
                    'Texting while driving is banned statewide.'
                ],
                enforcement: 'State troopers and local sheriffs utilizing laser speed traps.'
            },
            NY: {
                speedLimit: '55-65 mph (Highways), 25 mph (NYC city speed limit)',
                tips: [
                    'No right turn on red is allowed in New York City.',
                    'E-ZPass is highly recommended for toll roads and bridges.',
                    'Alternate side parking rules are strictly enforced in NYC.'
                ],
                enforcement: 'Speed cameras in school zones and active toll booth violations.'
            }
        }
    },
    GBR: {
        documents: ['Valid Driving Licence', 'MOT Certificate', 'Motor Insurance Certificate', 'V5C Logbook'],
        emergency: { police: '999 or 101', ambulance: '999 or 111', roadside: '0800 824 100 (AA)' },
        helmetRule: 'Mandatory for all motorcycle riders (safety-approved helmets only).',
        seatbeltRule: 'Mandatory for all drivers and passengers. Driver is liable for minors.',
        mobileRule: 'Strictly prohibited to use a handheld phone; hands-free navigation is allowed.',
        states: {
            ENG: {
                speedLimit: '70 mph (Motorways), 30 mph (Urban / Built-up)',
                tips: [
                    'Drive on the left side of the road.',
                    'London Congestion Charge and ULEZ (Ultra Low Emission Zone) fees apply.',
                    'Give way to vehicles on roundabouts from the right.'
                ],
                enforcement: 'Fixed speed cameras (Gatso/HAAD) and average speed checks (SPECS).'
            },
            SCO: {
                speedLimit: '70 mph (Motorways), 30 mph (Urban)',
                tips: [
                    'Drive on the left side of the road.',
                    'Drunk driving BAC limit is 50mg/100ml blood, which is stricter than England (80mg).',
                    'Be cautious on single-track roads in Highlands; use passing places.'
                ],
                enforcement: 'Stricter breathalyzer check thresholds and average speed cameras.'
            }
        }
    },
    AUS: {
        documents: ['Driver Licence (English translation if foreign)', 'Vehicle Registration', 'Compulsory Third Party (CTP) Insurance'],
        emergency: { police: '000', ambulance: '000', roadside: '13 11 11 (NRMA)' },
        helmetRule: 'Mandatory for all motorcycle riders and bicycle riders in all states.',
        seatbeltRule: 'Mandatory for all vehicle occupants. Driver is penalized for unrestrained passengers.',
        mobileRule: 'Illegal to touch a mobile phone while driving. Automated detection cameras are active.',
        states: {
            NSW: {
                speedLimit: '110 km/h (Highways), 50 km/h (Urban)',
                tips: [
                    'Drive on the left side of the road.',
                    'Tolls apply on many Sydney motorways; link an e-toll tag beforehand.',
                    'Strict enforcement of mobile phone detection cameras.'
                ],
                enforcement: 'Mobile speed cameras, fixed speed cameras, and red-light speed cameras.'
            },
            VIC: {
                speedLimit: '110 km/h (Highways), 50 km/h (Urban)',
                tips: [
                    'Drive on the left side of the road.',
                    'Watch for "Hook Turns" at Melbourne CBD intersections (turning right from the left lane).',
                    'Toll roads (Linkt) require registration.'
                ],
                enforcement: 'Automated point-to-point average speed cameras on highways.'
            }
        }
    },
    SGP: {
        documents: ['Valid Driving Licence', 'Road Tax Disc/Validity', 'Certificate of Insurance'],
        emergency: { police: '999', ambulance: '995', roadside: '6743 1431 (AAS)' },
        helmetRule: 'Mandatory for motorcycle riders and pillions.',
        seatbeltRule: 'Mandatory for all passengers. Passengers below 1.35m need child booster seats.',
        mobileRule: 'Illegal to hold any mobile communication device while the vehicle is in motion.',
        states: {
            SG: {
                speedLimit: '80-90 km/h (Expressways), 50 km/h (Urban)',
                tips: [
                    'Drive on the left side of the road.',
                    'ERP (Electronic Road Pricing) gantries charge for entering restricted zones during peak hours.',
                    'Speed cameras are highly prevalent.'
                ],
                enforcement: 'Red light cameras, speed laser cameras, and mobile police patrols.'
            }
        }
    },
    ARE: {
        documents: ['Driving Licence', 'Vehicle Registration Card (Mulkiya)', 'Valid Car Insurance'],
        emergency: { police: '999', ambulance: '998', roadside: '800 782 (RTA)' },
        helmetRule: 'Mandatory for motorcycle riders.',
        seatbeltRule: 'Mandatory for all occupants inside the vehicle.',
        mobileRule: 'Handheld phone use is prohibited. Violations result in black points.',
        states: {
            DXB: {
                speedLimit: '100-120 km/h (Highways), 40-60 km/h (Urban)',
                tips: [
                    'There is a speed buffer of 20 km/h on Dubai highways (except Abu Dhabi).',
                    'Ensure Salik tag is installed for automatic highway toll payments.',
                    'Tailgating is heavily fined.'
                ],
                enforcement: 'Smart speed radars (Al-Burj) checking speed, seatbelts, and mobile phone usage.'
            },
            AUH: {
                speedLimit: '120-140 km/h (Highways - no buffer), 60 km/h (Urban)',
                tips: [
                    'Abu Dhabi has NO speed buffer; the speed limit is the absolute maximum.',
                    'Darikh toll gates are automated and require registration.',
                    'Observe lane discipline strictly.'
                ],
                enforcement: 'Smart radar systems automatically measuring average speed between gates.'
            }
        }
    },
    NPL: {
        documents: ['Driving License', 'Bluebook (Vehicle Registration)', 'Tax Clearance Certificate', 'Third Party Insurance'],
        emergency: { police: '100', ambulance: '102', roadside: '103' },
        helmetRule: 'Mandatory for the driver (strongly recommended for pillion).',
        seatbeltRule: 'Mandatory for driver and front passenger.',
        mobileRule: 'Using a mobile phone while driving is strictly prohibited.',
        states: {
            BAG: {
                speedLimit: '40-60 km/h (Highways), 30 km/h (Urban)',
                tips: [
                    'No-horn policy is strictly enforced in Kathmandu valley.',
                    'Expect heavy congestion and rough road conditions.',
                    'Traffic police (Traffic Prahari) conduct manual checks at multiple checkposts.'
                ],
                enforcement: 'Manual checking, breathe analyzer tests, and CCTV surveillance in Kathmandu.'
            }
        }
    },
    BTN: {
        documents: ['Driving License', 'Registration Certificate', 'Road Tax Receipt', 'Emission Certificate'],
        emergency: { police: '113', ambulance: '112', roadside: '111' },
        helmetRule: 'Mandatory for rider and pillion passenger.',
        seatbeltRule: 'Mandatory for driver and front passenger.',
        mobileRule: 'Strictly prohibited to use a mobile phone while driving.',
        states: {
            THI: {
                speedLimit: '50 km/h (Highways), 30 km/h (Urban)',
                tips: [
                    'Bhutan has NO traffic lights; traffic is directed by police officers at roundabouts.',
                    'Always give way to pedestrians at zebra crossings; penalties are severe.',
                    'Zero tolerance for honking unless in an emergency.'
                ],
                enforcement: 'High focus on pedestrian safety and speed control in towns.'
            }
        }
    }
};

// ── Translation & Simplification Database ──────────────────────────────────
const translationDatabase = {
    violations: {
        speeding: {
            english: `<strong>Over Speeding:</strong> Driving faster than the speed limit is illegal.<br>• <strong>Plain English:</strong> If a road says the limit is 50 km/h, driving at 60 km/h is a violation. It makes accidents more severe. Fines are doubled for commercial vehicles.`,
            tamil: `<strong>அதிவேகமாக ஓட்டுதல் (Speeding):</strong> அனுமதிக்கப்பட்ட வேக வரம்பை விட வேகமாக வாகனம் ஓட்டுவது சட்டவிரோதமானது.<br>• <strong>எளிய விளக்கம்:</strong> ஒரு சாலையில் வேக வரம்பு 50 கி.மீ என்று இருந்தால், நீங்கள் 60 கி.மீ வேகத்தில் சென்றால் அது சட்டப்படி குற்றமாகும். விபத்துக்கள் நேர்வதைத் தடுக்க இது கொண்டுவரப்பட்டது. லாரி, பேருந்து போன்ற வணிக வாகனங்களுக்கு அபராதம் இரண்டு மடங்காகும்.`,
            hindi: `<strong>ओवर स्पीडिंग (Speeding):</strong> सड़क पर तय गति सीमा से तेज़ गाड़ी चलाना गैरकानूनी है।<br>• <strong>सरल भाषा में:</strong> यदि किसी सड़क पर गति सीमा 50 किमी/घंटा है और आप 60 किमी/घंटा की गति से गाड़ी चलाते हैं, तो यह कानून का उल्लंघन है। ट्रक और बस जैसे व्यावसायिक वाहनों के लिए जुर्माना दोगुना है।`,
            telugu: `<strong>ఓవర్ స్పీడింగ్ (Speeding):</strong> నిర్ణీత వేగ పరిమితి కంటే వేగంగా వాహనం నడపడం చట్టవిరుద్ధం.<br>• <strong>సులభమైన వివరణ:</strong> ఒక రోడ్డుపై వేగ పరిమితి గంటకు 50 కి.మీ ఉండి, మీరు 60 కి.మీ వేగంతో నడిపితే, మీరు చట్టాన్ని ఉల్లంஞించినట్లే. ప్రమాద తీవ్రతను తగ్గించడానికి ఈ నియమం పెట్టారు. లారీలు, బస్సులు వంటి వాణిజ్య వాహనాలకు జరిమానా రెట్టింపు ఉంటుంది.`
        },
        safety: {
            english: `<strong>No Helmet or Seatbelt:</strong> Riding/driving without safety gear is a violation.<br>• <strong>Plain English:</strong> Two-wheeler riders and pillions must wear helmets. Car drivers and passengers must wear seatbelts. This prevents fatal injuries. Police can suspend your license for 3 months in cities if you violate this.`,
            tamil: `<strong>ஹெல்மெட் அல்லது சீட்பெல்ட் அணியாமை (No Helmet/Seatbelt):</strong> பாதுகாப்பு உபகரணங்கள் இல்லாமல் வாகனம் ஓட்டுவது குற்றமாகும்.<br>• <strong>எளிய விளக்கம்:</strong> இருசக்கர வாகனத்தில் செல்பவர்கள் (பின்னால் அமர்ந்திருப்பவர் உட்பட) ஹெல்மெட் அணிய வேண்டும். காரில் பயணிக்கும் அனைவரும் சீட்பெல்ட் அணிய வேண்டும். இது விபத்தின் போது பலத்த காயங்கள் ஏற்படுவதைத் தடுக்கும். ஹெல்மெட் அணியாமல் சென்றால் 3 மாதங்கள் வரை ஓட்டுநர் உரிமம் தற்காலிகமாக ரத்து செய்யப்படலாம்.`,
            hindi: `<strong>हेलमेट या सीटबेल्ट न पहनना (No Helmet/Seatbelt):</strong> सुरक्षा उपकरणों के बिना वाहन चलाना कानून का उल्लंघन है।<br>• <strong>सरल भाषा में:</strong> दुपहिया वाहन चालकों और पीछे बैठने वालों को हेलमेट पहनना चाहिए। कार चालक और सभी यात्रियों को सीट बेल्ट पहननी चाहिए। यह दुर्घटना के समय गंभीर चोटों से बचाता है। हेलमेट न पहनने पर पुलिस 3 महीने के लिए लाइसेंस निलंबित कर सकती है।`,
            telugu: `<strong>హెల్మెట్ లేదా సీట్ బెల్ట్ ధరించకపోవడం (No Helmet/Seatbelt):</strong> రక్షణ కవచాలు లేకుండా వాహనం నడపడం నేరం.<br>• <strong>సులభమైన వివరణ:</strong> ద్విచక్ర వాహనం నడిపేవారు మరియు వెనుక కూర్చునేవారు తప్పనిసరిగా ஹெల్మెట్ ధరించాలి. కారులో ప్రయాణించే వారంతా సీట్ బెల్ట్ పెట్టుకోవాలి. ప్రమాదాల్లో ప్రాణాపాయం నుండి రక్షించుకోవడానికి ఇది అవసరం. నిబంధనలు ఉల్లంఘిస్తే 3 నెలల పాటు లైసెన్స్ రద్దు కావచ్చు.`
        },
        license: {
            english: `<strong>Driving Without License:</strong> Operating a vehicle without a valid driving license is illegal.<br>• <strong>Plain English:</strong> You must always have a valid, active driving license. Physical card or official digital copies in DigiLocker/mParivahan are accepted. Violating this leads to a heavy fine up to ₹5,000.`,
            tamil: `<strong>உரிமம் இல்லாமல் வாகனம் ஓட்டுதல் (Driving Without License):</strong> ஓட்டுநர் உரிமம் இல்லாமல் வாகனம் ஓட்டுவது கடுமையான குற்றமாகும்.<br>• <strong>எளிய விளக்கம்:</strong> உங்களிடம் எப்போதும் செல்லுபடியாகும் ஓட்டுநர் உரிமம் இருக்க வேண்டும். அசல் கார்டு அல்லது டிஜிலாக்கர்/எம்-பரிவாஹனில் உள்ள டிஜிட்டல் நகல் ஏற்றுக்கொள்ளப்படும். உரிமம் இல்லாமல் ஓட்டினால் ₹5,000 வரை அபராதம் விதிக்கப்படலாம்.`,
            hindi: `<strong>बिना लाइसेंस के गाड़ी चलाना (Driving Without License):</strong> बिना वैध ड्राइविंग लाइसेंस के वाहन चलाना गैरकानूनी है।<br>• <strong>सरल भाषा में:</strong> आपके पास हमेशा एक वैध ड्राइविंग लाइसेंस होना चाहिए। भौतिक कार्ड या डिजीलॉकर/एमपरिवहन ऐप में डिजिटल प्रति स्वीकार की जाती है। बिना लाइसेंस के गाड़ी चलाने पर ₹5,000 तक का भारी जुर्माना हो सकता है।`,
            telugu: `<strong>లైసెన్స్ లేకుండా వాహనం నడపడం (Driving Without License):</strong> చెల్లుబాటు అయ్యే డ్రైవింగ్ లైసెన్స్ లేకుండా వాహనం నడపడం నేరం.<br>• <strong>సులభమైన వివరణ:</strong> మీ వద్ద ఎల్లప్పుడూ సక్రియంగా ఉన్న డ్రైవింగ్ లైసెన్స్ ఉండాలి. భౌతిక కార్డు లేదా డిజిలాకర్/ఎమ్ పరివాహన్ లోని డిజిటల్ కాపీ అయినా చెల్లుతుంది. దీనిని ఉల్లంఘిస్తే ₹5,000 వరకు భారీ జరిమానా పడుతుంది.`
        },
        substances: {
            english: `<strong>Drunk Driving:</strong> Operating a vehicle after consuming alcohol or drugs is illegal.<br>• <strong>Plain English:</strong> If the breathalyzer shows more than 30mg of alcohol per 100ml of blood, you are over the limit. First offense leads to ₹10,000+ fine, 6 months in jail, and vehicle impoundment. Fines cannot be settled on the spot; you must go to court.`,
            tamil: `<strong>மது அருந்திவிட்டு வாகனம் ஓட்டுதல் (Drunk Driving):</strong> மது அல்லது போதைப்பொருள் உட்கொண்டு வாகனம் ஓட்டுவது சட்டவிரோதமானது.<br>• <strong>எளிய விளக்கம்:</strong> சோதனையில் 100 மி.லி இரத்தத்தில் 30 மி.கி-க்கு மேல் மது இருப்பது கண்டறியப்பட்டால் அது குற்றமாகும். இதற்கு ₹10,000-க்கு மேல் அபராதம், 6 மாதங்கள் வரை சிறைத்தண்டனை மற்றும் வண்டி பறிமுதல் செய்யப்படலாம். சம்பவ இடத்திலேயே அபராதம் செலுத்த முடியாது, நீதிமன்றம் தான் செல்ல வேண்டும்.`,
            hindi: `<strong>शराब पीकर गाड़ी चलाना (Drunk Driving):</strong> शराब या नशीले पदार्थों के सेवन के बाद वाहन चलाना सख्त मना है।<br>• <strong>सरल भाषा में:</strong> यदि ब्रेथलाइज़र टेस्ट में 100 मिलीलीटर खून में 30 मिलीग्राम से अधिक अल्कोहल मिलता है, तो आप दोषी हैं। पहली बार पकड़े जाने पर ₹10,000+ जुर्माना, 6 महीने तक की जेल और गाड़ी जब्त हो सकती है। जुर्माने का भुगतान मौके पर नहीं, बल्कि कोर्ट में होता है।`,
            telugu: `<strong>మద్యం సేవించి వాహనం నడపడం (Drunk Driving):</strong> మద్యం లేదా మత్తుపదార్థాలు సేవించి వాహనం నడపడం చట్టవిరుద్ధం.<br>• <strong>సులభమైన వివరణ:</strong> శ్వాస పరీక్షలో (breathalyzer) మీ 100 మి.లీ రక్తంలో 30 మి.గ్రా కంటే ఎక్కువ ఆల్కహాల్ ఉంటే, అది చట్టవిరుద్ధం. మొదటి తప్పుకు ₹10,000 పైగా జరిమానా, 6 నెలల జైలు శిక్ష మరియు వాహన జప్తు ఉంటాయి. ఘటనా స్థలంలోనే జరిమానా చెల్లించడానికి వీలు లేదు, కోర్టుకు వెళ్లాల్సిందే.`
        },
        environmental: {
            english: `<strong>No Valid PUC Certificate:</strong> Driving a vehicle without emissions certification is a violation.<br>• <strong>Plain English:</strong> Every vehicle must undergo periodic emission tests and hold a valid Pollution Under Control (PUC) certificate. Driving without it causes heavy pollution and carries a ₹10,000 fine. It also voids your vehicle insurance if you get into an accident.`,
            tamil: `<strong>மாசு கட்டுப்பாட்டு சான்றிதழ் இல்லாமை (No PUC Certificate):</strong> புகைச்சான்றிதழ் இல்லாமல் வாகனம் ஓட்டுவது குற்றமாகும்.<br>• <strong>எளிய விளக்கம்:</strong> அனைத்து வாகனங்களுக்கும் குறிப்பிட்ட கால இடைவெளில் புகை பரிசோதனை செய்யப்பட்டு மாசு கட்டுப்பாட்டு (PUC) சான்றிதழ் வைத்திருக்க வேண்டும். இது இல்லாமல் ஓட்டினால் ₹10,000 அபராதம் விதிக்கப்படும். விபத்து நேர்ந்தால் இன்சூரன்ஸ் தொகையும் கிடைக்காது.`,
            hindi: `<strong>बिना प्रदूषण प्रमाण पत्र (No PUC Certificate):</strong> बिना वैध उत्सर्जन प्रमाण पत्र के वाहन चलाना कानूनन अपराध है।<br>• <strong>सरल भाषा में:</strong> हर गाड़ी का प्रदूषण टेस्ट होना चाहिए और उनके पास वैध प्रदूषण नियंत्रण (PUC) प्रमाण पत्र होना चाहिए। इसके बिना गाड़ी चलाने पर ₹10,000 का जुर्माना लगता है। दुर्घटना होने पर आपकी गाड़ी का बीमा भी अमान्य हो जाता है।`,
            telugu: `<strong>కాలుష్య ధృవీకరణ పత్రం లేకపోవడం (No PUC Certificate):</strong> కాలుష్య ధృవీకరణ పత్రం (PUC) లేకుండా వాహనం నడపడం నేరం.<br>• <strong>సులభమైన వివరణ:</strong> ప్రతి వాహనానికి కాలుష్య పరీక్షలు చేయించి, కాలుష్య నియంత్రణ (PUC) ధృవీకరణ పత్రం కలిగి ఉండాలి. ఇది లేకపోతే ₹10,000 జరిమానా పడుతుంది. ప్రమాదం జరిగితే మీ వాహన బీమా కూడా వర్తించదు.`
        },
        mobile: {
            english: `<strong>Using Mobile While Driving:</strong> Using a handheld phone while driving or riding is strictly prohibited.<br>• <strong>Plain English:</strong> You cannot hold or use a phone while driving (no calling, no texting). It distracts attention and counts as dangerous driving. The fine is ₹5,000. Repeat offenses can lead to a 3-month license suspension.`,
            tamil: `<strong>மொபைல் போன் பயன்படுத்துதல் (Using Mobile While Driving):</strong> வாகனம் ஓட்டும்போது கையில் மொபைல் போன் பயன்படுத்துவது முற்றிலும் தடைசெய்யப்பட்டுள்ளது.<br>• <strong>எளிய விளக்கம்:</strong> ஓட்டும்போதோ அல்லது சவாரி செய்யும்போதோ மொபைல் போனை கையில் பிடித்து பேசவோ அல்லது மெசேஜ் அனுப்பவோ கூடாது. இது உங்கள் கவனத்தை சிதறடிக்கும் என்பதால் ஆபத்தான ஓட்டமாக கருதப்படுகிறது. இதற்கு ₹5,000 அபராதமாகும். மீண்டும் இதே தவறைச் செய்தால் 3 மாதங்களுக்கு உரிமம் ரத்து செய்யப்படும்.`,
            hindi: `<strong>गाड़ी चलाते समय मोबाइल का उपयोग:</strong> ड्राइविंग के दौरान हाथ में मोबाइल फोन का इस्तेमाल करना सख्त मना है।<br>• <strong>सरल भाषा में:</strong> वाहन चलाते समय आप फोन को हाथ में लेकर बात या मैसेज नहीं कर सकते। इससे आपका ध्यान भटकता है और इसे खतरनाक ड्राइविंग माना जाता है। जुर्माना ₹5,000 है। दोबारा पकड़े जाने पर 3 महीने के लिए लाइसेंस निलंबित हो सकता है।`,
            telugu: `<strong>వాహనం నడిపేటప్పుడు మొబైల్ ఫోన్ వాడకం:</strong> వాహనం నడిపేటప్పుడు చేతితో మొబైల్ ఫోన్ ఉపయోగించడం పూర్తిగా నిషేధించబడింది.<br>• <strong>సులభమైన వివరణ:</strong> డ్రైవింగ్ చేసేటప్పుడు ఫోన్ చేతిలో పట్టుకుని మాట్లాడటం లేదా మెసేజ్ చేయడం చేయకూడదు. ఇది మీ దృష్టిని మళ్లించి ప్రమాదకరంగా మారుస్తుంది. దీనికి ₹5,000 జరిమానా ఉంటుంది. మళ్లీ అదే తప్పు చేస్తే 3 నెలల పాటు లైసెన్స్ రద్దు కావచ్చు.`
        },
        parking: {
            english: `<strong>Illegal Parking:</strong> Parking your vehicle in restricted or obstructive areas is illegal.<br>• <strong>Plain English:</strong> You must not park in no-parking zones, yellow lines, or near gates and junctions where you block others. The police can tow your vehicle, and you will have to pay the fine plus towing/custody charges.`,
            tamil: `<strong>தவறான இடத்தில் பார்க்கிங் செய்தல் (Illegal Parking):</strong> போக்குவரத்திற்கு இடையூறாக அல்லது அனுமதிக்கப்படாத இடத்தில் வாகனத்தை நிறுத்துவது குற்றமாகும்.<br>• <strong>எளிய விளக்கம்:</strong> நோ-பார்க்கிங் மண்டலங்கள், மஞ்சள் கோடுகள் அல்லது பிறர் வாகனங்கள் செல்ல தடையாக வாகனங்களை நிறுத்தக்கூடாது. மீறினால் போலீஸ் உங்கள் வாகனத்தை இழுத்துச் சென்றுவிடுவார்கள். அதற்கு நீங்கள் அபராதத்துடன் டோயிங் கட்டணத்தையும் செலுத்த வேண்டும்.`,
            hindi: `<strong>अवैध पार्किंग (Illegal Parking):</strong> प्रतिबंधित या बाधा डालने वाले स्थानों पर वाहन खड़ा करना गैरकानूनी है।<br>• <strong>सरल भाषा में:</strong> आपको नो-पार्किंग क्षेत्र, पीली लाइनों या गेट और जंक्शन के पास गाड़ी नहीं खड़ी करनी चाहिए जहां दूसरों का रास्ता रुके। पुलिस आपकी गाड़ी को टोह (tow) कर सकती है, और आपको जुर्माना व टोह शुल्क देना होगा।`,
            telugu: `<strong>అక్రమ పార్కింగ్ (Illegal Parking):</strong> అనుమతి లేని చోట లేదా ఇతరులకు అడ్డుగా వాహనాన్ని నిలపడం చట్టవిరుద్ధం.<br>• <strong>సులభమైన వివరణ:</strong> నో-పార్కింగ్ జోన్లు, పసుపు గీతలపై లేదా ఇతరుల గేట్ల వద్ద వాహనాలను పార్క్ చేయకూడదు. అలా చేస్తే పోలీసులు మీ వాహనాన్ని లాక్కెళ్లిపోతారు. జరిమానాతో పాటు టోయింగ్ ఛార్జీలు కూడా కట్టాల్సి ఉంటుంది.`
        }
    },
    rights: {
        'right-1': {
            english: `<strong>DigiLocker Validity:</strong> Digital copies of your driving license, RC, insurance, and PUC stored in DigiLocker or mParivahan are legally identical to original physical papers under the IT Act 2000 and government rules. Officers cannot refuse them or fine you for not having physical papers.`,
            tamil: `<strong>டிஜிலாக்கர் அங்கீகாரம் (DigiLocker Validity):</strong> டிஜிலாக்கர் (DigiLocker) அல்லது எம்-பரிவாஹன் (mParivahan) செயலிகளில் உள்ள உங்கள் ஓட்டுநர் உரிமம், ஆர்.சி, காப்பீடு மற்றும் புகைச்சான்றிதழ் ஆகியவை அசல் காகித ஆவணங்களுக்கு இணையான சட்டபூர்வ மதிப்புடையவை. அசல் தாள்களைக் காட்டவில்லை என்பதற்காக போலீசார் உங்களுக்கு அபராதம் விதிக்க முடியாது.`,
            hindi: `<strong>डिजीलॉकर की वैधता (DigiLocker Validity):</strong> डिजीलॉकर या एमपरिवहन ऐप में रखे गए आपके ड्राइविंग लाइसेंस, आरसी, बीमा और प्रदूषण प्रमाण पत्र की डिजिटल कॉपियां आईटी अधिनियम 2000 के तहत भौतिक दस्तावेजों के समान ही वैध हैं। भौतिक कागज न होने पर पुलिस जुर्माना नहीं लगा सकती।`,
            telugu: `<strong>డిజిలాకర్ చెల్లుబాటు (DigiLocker Validity):</strong> డిజిలాకర్ (DigiLocker) లేదా ఎమ్ పరివాహన్ లోని మీ డ్రైవింగ్ లైసెన్స్, ఆర్.సి, బీమా మరియు PUC ల డిజిటల్ పత్రాలు చట్టబద్ధంగా చెల్లుతాయి. భౌతిక పత్రాలు లేవనే నెపంతో పోలీసులు మీకు జరిమానా విధించలేరు.`
        },
        'right-2': {
            english: `<strong>On-Spot Fine Collection Authority:</strong> Only officers of the rank of Sub-Inspector (SI) or above are authorized to collect traffic fines on the spot. Constables or Head Constables can stop you but cannot collect cash unless they have an official e-challan device or receipt book. You have the right to politely ask for their ID and rank.`,
            tamil: `<strong>சம்பவ இடத்தில் அபராதம் வசூலிக்கும் அதிகாரம் (On-Spot Fine Authority):</strong> சப்-இன்ஸ்பெக்டர் (SI) அல்லது அதற்கு மேற்பட்ட உயர் பதவி அதிகாரிகளுக்கு மட்டுமே சம்பவ இடத்திலேயே அபராதம் வசூலிக்க அதிகாரம் உண்டு. கான்ஸ்டபிள்கள் உங்களை நிறுத்தலாமே தவிர, இ-சல்லான் சாதனம் அல்லது ரசீது புத்தகம் இல்லாமல் பணம் வாங்க முடியாது. நீங்கள் அவர்களின் அடையாள அட்டையை கேட்கலாம்.`,
            hindi: `<strong>मौके पर जुर्माना वसूलने का अधिकार (On-Spot Fine Authority):</strong> केवल सब-इंस्पेक्टर (SI) या उससे ऊपर के रैंक के अधिकारियों को ही मौके पर जुर्माना वसूलने का अधिकार है। कांस्टेबल या हेड कांस्टेबल आपको रोक सकते हैं लेकिन बिना आधिकारिक ई-चालान मशीन या रसीद बुक के पैसे नहीं ले सकते। आप विनम्रता से उनका आईडी कार्ड मांग सकते हैं।`,
            telugu: `<strong>ఘటనా స్థలంలో జరిమానా వసూలు అధికారం (On-Spot Fine Authority):</strong> సబ్ ఇన్ స్పెక్టర్ (SI) లేదా అంతకంటే పై స్థాయి అధికారికి మాత్రమే స్పాట్ లో జరిమానాలు వసూలు చేసే అధికారం ఉంది. కానిస్టేబుల్స్ మిమ్మల్ని ఆపగలరు కానీ ఈ-చలాన్ మెషిన్ లేదా రశీదు పుస్తకం లేకుండా డబ్బులు తీసుకోలేరు. మీరు వారి ఐడీ మరియు హోదాను అడగవచ్చు.`
        },
        'right-3': {
            english: `<strong>Vehicle Seizure Protection Rules:</strong> Police can seize your vehicle only under specific conditions (e.g., driving unregistered, driving without license, or heavily intoxicated). If seized, the officer MUST provide an official, signed seizure memo listing every item and the vehicle details. They cannot simply take your keys and drive away.`,
            tamil: `<strong>வாகனப் பறிமுதல் பாதுகாப்பு விதிகள் (Vehicle Seizure Rules):</strong> பதிவு செய்யப்படாத வாகனம், உரிமம் இல்லாமல் ஓட்டுதல் அல்லது அதிக குடிபோதையில் ஓட்டுதல் போன்ற குறிப்பிட்ட சில காரணங்களுக்காக மட்டுமே போலீசார் உங்கள் வண்டியைப் பறிமுதல் செய்ய முடியும். அவ்வாறு பறிமுதல் செய்யும் போது, பறிமுதல் செய்யப்பட்ட பொருட்களின் விவரங்களுடன் கூடிய அதிகாரப்பூர்வ கையொப்பமிட்ட ரசீதை அவர்கள் வழங்க வேண்டும்.`,
            hindi: `<strong>वाहन जब्ती सुरक्षा नियम (Vehicle Seizure Rules):</strong> पुलिस कुछ विशेष परिस्थितियों में ही आपकी गाड़ी जब्त कर सकती है (जैसे बिना रजिस्ट्रेशन, बिना लाइसेंस या भारी नशे में गाड़ी चलाना)। जब्त करने पर अधिकारी को एक आधिकारिक जब्ती मेमो देना होगा जिसमें गाड़ी के विवरण और हस्ताक्षर होंगे। वे सीधे आपकी चाबी नहीं छीन सकते।`,
            telugu: `<strong>వాహన జప్తు రక్షణ నియమాలు (Vehicle Seizure Rules):</strong> లైసెన్స్ లేకపోవడం, రిజిస్ట్రేషన్ లేకపోవడం లేదా విపరీతంగా మద్యం సేవించడం వంటి కొన్ని నిర్దిష్ట కారణాల వల్లే పోలీసులు వాహనాన్ని జప్తు చేయగలరు. అలా చేసినప్పుడు వారు ఖచ్చితంగా సంతకం చేసిన జప్తు పత్రాన్ని (memo) ఇవ్వాలి. వారు నేరుగా మీ తాళాలు తీసుకుని వెళ్ళలేరు.`
        },
        'right-4': {
            english: `<strong>Breathalyzer Test Rights & Safeguards:</strong> Before testing your breath for alcohol, you have the right to demand that the officer uses a new, sterile, unused plastic straw/nozzle on the machine. If the test returns positive, you have the right to request an immediate medical blood test at a government hospital to confirm the exact alcohol level.`,
            tamil: `<strong>மூச்சுப் பரிசோதனை உரிமைகள் (Breathalyzer Test Rights):</strong> மூச்சுப் பரிசோதனை செய்வதற்கு முன், ஊதுகுழலில் புதிய, சுத்தமான பிளாஸ்டிக் குழாயைப் பயன்படுத்துமாறு நீங்கள் கோரலாம். சோதனையில் பாசிட்டிவ் என்று வந்தால், துல்லியமான மது அளவை உறுதிப்படுத்த அரசு மருத்துவமனையில் உடனடி இரத்தப் பரிசோதனை செய்யக் கோர உங்களுக்கு உரிமை உண்டு.`,
            hindi: `<strong>ब्रेथलाइज़र टेस्ट के अधिकार (Breathalyzer Test Rights):</strong> ब्रेथलाइज़र टेस्ट करने से पहले आपको यह मांग करने का अधिकार है कि अधिकारी मशीन पर एक नई और साफ़ प्लास्टिक नली (straw) लगाए। यदि परिणाम पॉजिटिव आता है, तो आप सटीक अल्कोहल स्तर जानने के लिए सरकारी अस्पताल में तत्काल मेडिकल रक्त परीक्षण की मांग कर सकते हैं।`,
            telugu: `<strong>బ్రీత్ అనలైజర్ పరీక్ష హక్కులు (Breathalyzer Test Rights):</strong> శ్వాస పరీక్షకు ముందు మెషిన్ కు కొత్త, శుభ్రమైన ప్లాస్టిక్ పైపు అమర్చాలని కోరే హక్కు మీకు ఉంది. ఒకవేళ పరీక్షలో మద్యం తాగినట్లు చూపిస్తే, ఖచ్చితమైన శాతాన్ని తెలుసుకోవడానికి ప్రభుత్వ ఆసుపత్రిలో రక్త పరీక్ష చేయించాల్సిందిగా కోరవచ్చు.`
        }
    }
};

// ── IndexedDB Offline Storage ──────────────────────────────────────────────
const DB_NAME = 'DriveLegalDB';
const DB_VERSION = 1;
let db = null;

function initIndexedDB() {
    return new Promise((resolve, reject) => {
        const req = indexedDB.open(DB_NAME, DB_VERSION);
        req.onupgradeneeded = (e) => {
            const d = e.target.result;
            if (!d.objectStoreNames.contains('laws')) {
                d.createObjectStore('laws', { keyPath: 'id' });
            }
            if (!d.objectStoreNames.contains('cache')) {
                d.createObjectStore('cache', { keyPath: 'key' });
            }
        };
        req.onsuccess = (e) => {
            db = e.target.result;
            appState.dbReady = true;
            seedOfflineDB();
            resolve(db);
        };
        req.onerror = () => reject(req.error);
    });
}

function seedOfflineDB() {
    if (!db) return;
    const tx = db.transaction('laws', 'readwrite');
    const store = tx.objectStore('laws');
    // Seed a snapshot of the database
    Object.keys(legalDatabase).forEach(countryCode => {
        const country = legalDatabase[countryCode];
        Object.keys(country.states).forEach(stateCode => {
            const state = country.states[stateCode];
            Object.keys(state.violations).forEach(violKey => {
                const v = state.violations[violKey];
                store.put({
                    id: `${countryCode}-${stateCode}-${violKey}`,
                    country: countryCode, state: stateCode, violation: violKey,
                    data: v
                });
            });
        });
    });
}

async function getFromOfflineDB(country, state, violation) {
    return new Promise((resolve, reject) => {
        if (!db) { resolve(null); return; }
        const tx = db.transaction('laws', 'readonly');
        const store = tx.objectStore('laws');
        const req = store.get(`${country}-${state}-${violation}`);
        req.onsuccess = () => resolve(req.result ? req.result.data : null);
        req.onerror = () => resolve(null);
    });
}

// ── DOM Selectors ──────────────────────────────────────────────────────────
const selectCountry = document.getElementById('select-country');
const selectState   = document.getElementById('select-state');
const selectCity    = document.getElementById('select-city');
const btnGps        = document.getElementById('btn-gps');
const toggleOffline = document.getElementById('toggle-offline');
const currentLocationDisplay = document.getElementById('current-location-display');
const dbStatusText  = document.getElementById('db-status-text');
const dbStatusDot   = document.getElementById('db-status-dot');
const gpsStatusMsg  = document.getElementById('gps-status-msg');
const offlineBanner = document.getElementById('offline-banner');

const selectVehicle   = document.getElementById('select-vehicle');
const selectViolation = document.getElementById('select-violation');
const calcPlaceholder    = document.getElementById('calc-placeholder');
const calcResultDetails  = document.getElementById('calc-result-details');
const calcTotalValue     = document.getElementById('calc-total-value');
const calcBaseValue      = document.getElementById('calc-base-value');
const calcStateValue     = document.getElementById('calc-state-value');
const calcStateLabel     = document.getElementById('calc-state-label');
const calcCompoundValue  = document.getElementById('calc-compound-value');
const calcLegalClause    = document.getElementById('calc-legal-clause');
const calcActionAlert    = document.getElementById('calc-action-alert');

const chatMessagesContainer = document.getElementById('chat-messages-container');
const chatInput  = document.getElementById('chat-input');
const btnSendChat = document.getElementById('btn-send-chat');

const explorerSearch         = document.getElementById('explorer-search');
const explorerFilterCategory = document.getElementById('explorer-filter-category');
const explorerTableBody      = document.getElementById('explorer-table-body');
const tableHeaderStateFine   = document.getElementById('table-header-state-fine');

const btnSaveApiKey  = document.getElementById('btn-save-api-key');
const apiKeyInput    = document.getElementById('api-key-input');

// ── Initialization ─────────────────────────────────────────────────────────
async function init() {
    await initIndexedDB();
    setupEventListeners();
    populateStates(appState.state, appState.city);
    updateLocationDisplay();
    populateViolationsDropdown();
    recalculateChallan();
    renderLawExplorer();
    populateTravelDropdowns();
    compareTravelRules();
    setupSidebarRouter();
    setupSignRecognition();
    setupCitizenRights();
    initGeoLookup();
    showDbStatus(true);
}

function setupEventListeners() {
    selectCountry.addEventListener('change', () => {
        if (isSyncingLocation) return;
        appState.country = selectCountry.value;
        populateStates();
        updateLocationDisplay();
        populateViolationsDropdown();
        recalculateChallan();
        renderLawExplorer();
    });
    selectState.addEventListener('change', () => {
        if (isSyncingLocation) return;
        appState.state = selectState.value;
        populateCities();
        updateLocationDisplay();
        recalculateChallan();
        renderLawExplorer();
    });
    selectCity.addEventListener('change', () => {
        if (isSyncingLocation) return;
        appState.city = selectCity.value;
        updateLocationDisplay();
        recalculateChallan();
    });
    selectVehicle.addEventListener('change', () => {
        appState.vehicleType = selectVehicle.value;
        recalculateChallan();
        renderGeoLocalFees();
    });
    selectViolation.addEventListener('change', recalculateChallan);
    btnGps.addEventListener('click', triggerGeoPageGPS);
    toggleOffline.addEventListener('change', toggleOfflineMode);
    btnSendChat.addEventListener('click', handleUserSendMessage);
    chatInput.addEventListener('keypress', (e) => { if (e.key === 'Enter') handleUserSendMessage(); });
    document.querySelectorAll('.suggest-chip').forEach(chip => {
        chip.addEventListener('click', () => {
            const q = chip.getAttribute('data-query');
            sendUserMessage(q);
            callClaudeAPI(q);
        });
    });
    explorerSearch.addEventListener('input', renderLawExplorer);
    explorerFilterCategory.addEventListener('change', renderLawExplorer);

    // Save API key settings
    if (btnSaveApiKey) {
        btnSaveApiKey.addEventListener('click', () => {
            appState.apiKey = apiKeyInput.value.trim();
            localStorage.setItem('drivelegal_api_key', appState.apiKey);
            addBotMessage('<strong>API Key & preferences saved.</strong> Groq AI engine updated.');
            alert('Settings and API preferences saved successfully!');
        });
        if (apiKeyInput) {
            apiKeyInput.value = appState.apiKey;
        }
    }
    
    // Travel Rules Assistant Events
    document.getElementById('btn-compare-rules').addEventListener('click', compareTravelRules);
    document.getElementById('btn-travel-swap').addEventListener('click', swapTravelLocations);

    // AI Rights Chat Event Listeners
    const btnSendRightsChat = document.getElementById('btn-send-rights-chat');
    const rightsChatInput = document.getElementById('rights-chat-input');
    if (btnSendRightsChat && rightsChatInput) {
        btnSendRightsChat.addEventListener('click', handleRightsUserSendMessage);
        rightsChatInput.addEventListener('keypress', (e) => {
            if (e.key === 'Enter') handleRightsUserSendMessage();
        });
    }

    // Rights Chat suggestion chips
    document.querySelectorAll('#rights-chat-suggestions .suggest-chip').forEach(chip => {
        chip.addEventListener('click', () => {
            const q = chip.getAttribute('data-query');
            sendRightsUserMessage(q);
            callRightsClaudeAPI(q);
        });
    });

    // Simplifier Modal Close handlers
    const btnSimplifierClose = document.getElementById('btn-simplifier-close');
    const simplifierModalBackdrop = document.getElementById('simplifier-modal-backdrop');
    if (btnSimplifierClose) {
        btnSimplifierClose.addEventListener('click', () => {
            document.getElementById('simplifier-modal').classList.add('hidden');
            if (window.speechSynthesis) window.speechSynthesis.cancel();
        });
    }
    if (simplifierModalBackdrop) {
        simplifierModalBackdrop.addEventListener('click', () => {
            document.getElementById('simplifier-modal').classList.add('hidden');
            if (window.speechSynthesis) window.speechSynthesis.cancel();
        });
    }

    // Language tab switcher inside modal
    document.querySelectorAll('.simplifier-tab').forEach(btn => {
        btn.addEventListener('click', () => {
            document.querySelectorAll('.simplifier-tab').forEach(t => t.classList.remove('active'));
            btn.classList.add('active');
            const lang = btn.getAttribute('data-lang');
            currentSimplifierLang = lang;
            if (currentSimplifierData) {
                const textContainer = document.getElementById('simplifier-text');
                textContainer.innerHTML = currentSimplifierData[lang];
                currentSimplifierText = currentSimplifierData[lang];
            }
            if (window.speechSynthesis) window.speechSynthesis.cancel();
            const ttsBtn = document.getElementById('btn-simplifier-tts');
            if (ttsBtn) {
                ttsBtn.classList.remove('speech-playing');
                ttsBtn.innerHTML = 'Listen (TTS)';
            }
        });
    });

    // Copy to clipboard handler inside modal
    const btnCopy = document.getElementById('btn-simplifier-copy');
    if (btnCopy) {
        btnCopy.addEventListener('click', () => {
            const tempDiv = document.createElement('div');
            tempDiv.innerHTML = currentSimplifierText;
            const cleanText = tempDiv.textContent || tempDiv.innerText || '';
            navigator.clipboard.writeText(cleanText).then(() => {
                const oldHtml = btnCopy.innerHTML;
                btnCopy.innerHTML = 'Copied!';
                setTimeout(() => { btnCopy.innerHTML = oldHtml; }, 1500);
            });
        });
    }

    // TTS speak/stop handler inside modal
    const btnTts = document.getElementById('btn-simplifier-tts');
    if (btnTts) {
        btnTts.addEventListener('click', () => {
            if (!window.speechSynthesis) {
                alert('Speech synthesis not supported in this browser.');
                return;
            }
            if (window.speechSynthesis.speaking) {
                window.speechSynthesis.cancel();
                btnTts.classList.remove('speech-playing');
                btnTts.innerHTML = 'Listen (TTS)';
                return;
            }
            const tempDiv = document.createElement('div');
            tempDiv.innerHTML = currentSimplifierText;
            const cleanText = tempDiv.textContent || tempDiv.innerText || '';
            
            const utterance = new SpeechSynthesisUtterance(cleanText);
            let langCode = 'en-US';
            if (currentSimplifierLang === 'tamil') langCode = 'ta-IN';
            else if (currentSimplifierLang === 'hindi') langCode = 'hi-IN';
            else if (currentSimplifierLang === 'telugu') langCode = 'te-IN';
            
            utterance.lang = langCode;
            const voices = window.speechSynthesis.getVoices();
            const voice = voices.find(v => v.lang.startsWith(langCode));
            if (voice) utterance.voice = voice;
            
            utterance.onend = () => {
                btnTts.classList.remove('speech-playing');
                btnTts.innerHTML = 'Listen (TTS)';
            };
            utterance.onerror = () => {
                btnTts.classList.remove('speech-playing');
                btnTts.innerHTML = 'Listen (TTS)';
            };
            btnTts.classList.add('speech-playing');
            btnTts.innerHTML = 'Stop Listening';
            window.speechSynthesis.speak(utterance);
        });
    }
}

// ── Dropdown Helpers ───────────────────────────────────────────────────────
function populateStates(targetState, targetCity) {
    const country = legalDatabase[appState.country];
    selectState.innerHTML = '';
    Object.keys(country.states).forEach(code => {
        const o = document.createElement('option');
        o.value = code;
        o.textContent = country.states[code].name;
        selectState.appendChild(o);
    });
    if (targetState && country.states[targetState]) {
        selectState.value = targetState;
    }
    appState.state = selectState.value;
    populateCities(targetCity);
}

function populateCities(targetCity) {
    const state = legalDatabase[appState.country].states[appState.state];
    selectCity.innerHTML = '';
    state.cities.forEach(city => {
        const o = document.createElement('option');
        o.value = city;
        o.textContent = city;
        selectCity.appendChild(o);
    });
    if (targetCity && state.cities.includes(targetCity)) {
        selectCity.value = targetCity;
    }
    appState.city = selectCity.value;
}

function populateViolationsDropdown() {
    const state = legalDatabase[appState.country].states[appState.state];
    selectViolation.innerHTML = '';
    Object.keys(state.violations).forEach(key => {
        const v = state.violations[key];
        const o = document.createElement('option');
        o.value = key;
        o.textContent = v.name;
        selectViolation.appendChild(o);
    });
}

function updateLocationDisplay() {
    const countryNames = {IND:'India',USA:'USA',GBR:'UK',AUS:'Australia',SGP:'Singapore',ARE:'UAE',NPL:'Nepal',BTN:'Bhutan'};
    const stateName = legalDatabase[appState.country].states[appState.state].name;
    currentLocationDisplay.textContent = `${appState.city}, ${stateName} (${countryNames[appState.country]})`;
    tableHeaderStateFine.textContent = `${stateName} Fine`;
}

// ── Real GPS Geolocation ───────────────────────────────────────────────────
function useRealGPS() {
    if (!navigator.geolocation) {
        showGpsMsg('GPS not supported by your browser.', 'error');
        return;
    }
    showGpsMsg('Acquiring GPS signal...', 'info');
    document.getElementById('location-dot').className = 'status-dot pulsing';

    navigator.geolocation.getCurrentPosition(
        async (position) => {
            const { latitude, longitude } = position.coords;
            showGpsMsg(`GPS: ${latitude.toFixed(4)}, ${longitude.toFixed(4)} — Matching jurisdiction...`, 'info');
            
            let match = geoFenceMatch(latitude, longitude);
            let isNearestFallback = false;
            
            if (!match) {
                match = findNearestGeofence(latitude, longitude);
                isNearestFallback = true;
            }
            
            if (match) {
                syncGeoLocationToGlobal(match.country, match.state, match.city, 'gps');
                if (isNearestFallback) {
                    showGpsMsg(`Locked to nearest match: ${match.city}, ${match.stateName}`, 'success');
                    addBotMessage(`<strong>GPS Coordinate Match:</strong> Coordinates matched nearest active jurisdiction <strong>${match.city}, ${match.stateName}</strong>. Traffic laws, compounding fees, and the calculator have been updated.`);
                } else {
                    showGpsMsg(`Geo-fenced to: ${match.city}, ${match.stateName}`, 'success');
                    addBotMessage(`<strong>GPS Geo-fence Match:</strong> Location locked to <strong>${match.city}, ${match.stateName}</strong>. Traffic laws, compounding fees, and the calculator have been updated for your jurisdiction.`);
                }
            } else {
                showGpsMsg(`Coords: ${latitude.toFixed(3)}°N, ${longitude.toFixed(3)}°E — No exact match.`, 'warning');
            }
            document.getElementById('location-dot').className = 'status-dot green';
        },
        (error) => {
            const msgs = {1:'Permission denied',2:'Position unavailable',3:'Request timed out'};
            showGpsMsg(`GPS Error: ${msgs[error.code] || error.message}. Manually select your location.`, 'error');
            document.getElementById('location-dot').className = 'status-dot';
        },
        { timeout: 8000, maximumAge: 60000, enableHighAccuracy: true }
    );
}

// Geo-fence bounding boxes (lat/lng approximate bounds)
const geofenceBounds = [
    // India
    { country:'IND', state:'KA', city:'Bengaluru', stateName:'Karnataka', minLat:12.7, maxLat:13.3, minLng:77.3, maxLng:77.9 },
    { country:'IND', state:'KA', city:'Mysuru',    stateName:'Karnataka', minLat:12.1, maxLat:12.5, minLng:76.5, maxLng:76.8 },
    { country:'IND', state:'MH', city:'Mumbai',    stateName:'Maharashtra', minLat:18.8, maxLat:19.3, minLng:72.7, maxLng:73.1 },
    { country:'IND', state:'MH', city:'Pune',      stateName:'Maharashtra', minLat:18.4, maxLat:18.7, minLng:73.7, maxLng:74.0 },
    { country:'IND', state:'DL', city:'New Delhi', stateName:'Delhi', minLat:28.5, maxLat:28.8, minLng:76.9, maxLng:77.3 },
    // Tamil Nadu
    { country:'IND', state:'TN', city:'Chennai',    stateName:'Tamil Nadu', minLat:12.8, maxLat:13.3, minLng:80.0, maxLng:80.4 },
    { country:'IND', state:'TN', city:'Coimbatore', stateName:'Tamil Nadu', minLat:10.8, maxLat:11.2, minLng:76.8, maxLng:77.2 },
    { country:'IND', state:'TN', city:'Madurai',    stateName:'Tamil Nadu', minLat:9.7, maxLat:10.1, minLng:78.0, maxLng:78.3 },
    // Kerala
    { country:'IND', state:'KL', city:'Kochi',              stateName:'Kerala', minLat:9.7, maxLat:10.1, minLng:76.1, maxLng:76.4 },
    { country:'IND', state:'KL', city:'Thiruvananthapuram', stateName:'Kerala', minLat:8.3, maxLat:8.7, minLng:76.7, maxLng:77.1 },
    { country:'IND', state:'KL', city:'Kozhikode',          stateName:'Kerala', minLat:11.1, maxLat:11.4, minLng:75.6, maxLng:76.0 },
    // USA
    { country:'USA', state:'CA', city:'Los Angeles',    stateName:'California', minLat:33.7, maxLat:34.4, minLng:-118.7, maxLng:-117.9 },
    { country:'USA', state:'CA', city:'San Francisco',  stateName:'California', minLat:37.7, maxLat:37.85, minLng:-122.5, maxLng:-122.3 },
    { country:'USA', state:'TX', city:'Houston',        stateName:'Texas', minLat:29.5, maxLat:30.1, minLng:-95.7, maxLng:-95.0 },
    { country:'USA', state:'TX', city:'Austin',         stateName:'Texas', minLat:30.1, maxLat:30.6, minLng:-97.9, maxLng:-97.5 },
    { country:'USA', state:'NY', city:'New York City',  stateName:'New York', minLat:40.5, maxLat:40.9, minLng:-74.3, maxLng:-73.7 },
    // UK
    { country:'GBR', state:'ENG', city:'London',     stateName:'England', minLat:51.3, maxLat:51.7, minLng:-0.5, maxLng:0.3 },
    { country:'GBR', state:'ENG', city:'Manchester', stateName:'England', minLat:53.3, maxLat:53.6, minLng:-2.4, maxLng:-2.1 },
    { country:'GBR', state:'SCO', city:'Edinburgh',  stateName:'Scotland', minLat:55.8, maxLat:56.1, minLng:-3.5, maxLng:-3.0 },
    { country:'GBR', state:'SCO', city:'Glasgow',    stateName:'Scotland', minLat:55.7, maxLat:56.0, minLng:-4.5, maxLng:-3.9 },
    // Australia
    { country:'AUS', state:'NSW', city:'Sydney',    stateName:'New South Wales', minLat:-34.2, maxLat:-33.5, minLng:150.6, maxLng:151.4 },
    { country:'AUS', state:'VIC', city:'Melbourne', stateName:'Victoria', minLat:-38.2, maxLat:-37.6, minLng:144.5, maxLng:145.3 },
    // Singapore (city-state)
    { country:'SGP', state:'SG', city:'Central Region', stateName:'Singapore', minLat:1.1, maxLat:1.5, minLng:103.6, maxLng:104.1 },
    // UAE
    { country:'ARE', state:'DXB', city:'Downtown Dubai', stateName:'Dubai', minLat:25.0, maxLat:25.4, minLng:55.1, maxLng:55.5 },
    { country:'ARE', state:'AUH', city:'Abu Dhabi City', stateName:'Abu Dhabi', minLat:24.2, maxLat:24.6, minLng:54.3, maxLng:54.8 },
    // Nepal
    { country:'NPL', state:'BAG', city:'Kathmandu', stateName:'Bagmati (Kathmandu)', minLat:27.6, maxLat:27.8, minLng:85.2, maxLng:85.5 },
    { country:'NPL', state:'BAG', city:'Lalitpur',   stateName:'Bagmati (Kathmandu)', minLat:27.6, maxLat:27.72, minLng:85.3, maxLng:85.4 },
    // Bhutan
    { country:'BTN', state:'THI', city:'Thimphu City', stateName:'Thimphu', minLat:27.3, maxLat:27.6, minLng:89.5, maxLng:89.8 },
    { country:'BTN', state:'THI', city:'Paro Town',    stateName:'Thimphu', minLat:27.35, maxLat:27.55, minLng:89.3, maxLng:89.6 },
];

function geoFenceMatch(lat, lng) {
    // Sort bounds by bounding box area ascending to check specific/nested jurisdictions first
    const sorted = [...geofenceBounds].sort((a, b) => {
        const areaA = (a.maxLat - a.minLat) * (a.maxLng - a.minLng);
        const areaB = (b.maxLat - b.minLat) * (b.maxLng - b.minLng);
        return areaA - areaB;
    });
    for (const zone of sorted) {
        if (lat >= zone.minLat && lat <= zone.maxLat && lng >= zone.minLng && lng <= zone.maxLng) {
            return zone;
        }
    }
    return null;
}

// ── Voice Assistant Engine (Auto Language Detection) ──────────────────────
const voiceAssistant = {
    recognition: null,
    isListening: false,
    ttsEnabled: true,
    currentLang: 'auto',       // 'auto' | 'en-IN' | 'ta-IN' | 'hi-IN' | 'te-IN' | 'ml-IN'
    detectedLang: 'en-IN',     // resolved language after auto-detect
    currentContext: 'ai-assistant',
    isSupported: false,
    SpeechRecognition: null,
    retryAttempt: 0,           // how many times we've retried with a new lang
    maxRetries: 1,

    // ── Language config table ────────────────────────────────────────────────
    LANG_CONFIG: {
        'en-IN': { name: 'English',   flag: '', ttsLang: 'en-IN', prompt: 'English' },
        'ta-IN': { name: 'Tamil',     flag: '', ttsLang: 'ta-IN', prompt: 'Tamil (தமிழ்)' },
        'hi-IN': { name: 'Hindi',     flag: '', ttsLang: 'hi-IN', prompt: 'Hindi (हिंदी)' },
        'te-IN': { name: 'Telugu',    flag: '', ttsLang: 'te-IN', prompt: 'Telugu (తెలుగు)' },
        'ml-IN': { name: 'Malayalam', flag: '', ttsLang: 'ml-IN', prompt: 'Malayalam (മലയാളം)' },
    },

    // ── Unicode script detection ─────────────────────────────────────────────
    detectLangFromScript(text) {
        if (!text || !text.trim()) return null;
        const counts = { ta: 0, hi: 0, te: 0, ml: 0 };
        for (const ch of text) {
            const cp = ch.codePointAt(0);
            if (cp >= 0x0B80 && cp <= 0x0BFF) counts.ta++; // Tamil
            else if (cp >= 0x0900 && cp <= 0x097F) counts.hi++; // Devanagari (Hindi)
            else if (cp >= 0x0C00 && cp <= 0x0C7F) counts.te++; // Telugu
            else if (cp >= 0x0D00 && cp <= 0x0D7F) counts.ml++; // Malayalam
        }
        const total = text.replace(/\s/g, '').length || 1;
        // If any script > 15% of chars, identify it
        const threshold = total * 0.15;
        if (counts.ta >= threshold) return 'ta-IN';
        if (counts.hi >= threshold) return 'hi-IN';
        if (counts.te >= threshold) return 'te-IN';
        if (counts.ml >= threshold) return 'ml-IN';
        return 'en-IN'; // default to English
    },

    // ── Language candidates to try for auto-detect ───────────────────────────
    // Order matters: try Indic langs first for better transcription accuracy
    AUTO_LANG_SEQUENCE: ['hi-IN', 'ta-IN', 'te-IN', 'ml-IN', 'en-IN'],
    autoLangIndex: 0,

    // ── Init ─────────────────────────────────────────────────────────────────
    init() {
        const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
        if (!SR) {
            console.warn('SpeechRecognition not supported.');
            document.querySelectorAll('.btn-mic, .floating-voice-btn').forEach(el => {
                el.style.opacity = '0.4';
                el.title = 'Voice not supported. Use Chrome/Edge.';
                el.disabled = true;
            });
            return;
        }
        this.isSupported = true;
        this.SpeechRecognition = SR;
        this.createRecognition('hi-IN'); // start with Hindi for broad Indic coverage
        this.setupUIHandlers();
    },

    createRecognition(lang) {
        if (this.recognition) {
            try { this.recognition.abort(); } catch(e) {}
        }
        const rec = new this.SpeechRecognition();
        rec.continuous      = false;
        rec.interimResults  = true;
        rec.maxAlternatives = 3;
        rec.lang            = lang;
        this.recognition    = rec;
        this.bindHandlers();
    },

    bindHandlers() {
        const rec = this.recognition;

        rec.onstart = () => {
            this.isListening = true;
            const langName = this.currentLang === 'auto'
                ? 'Auto-Detect'
                : (this.LANG_CONFIG[this.currentLang]?.name || this.currentLang);
            this.setStatus('Listening… speak in any language');
            this.setOrb('listening');
            this.setListenBtn('Stop');
            this.clearTranscript();
            document.querySelectorAll('.btn-mic').forEach(b => b.classList.add('listening'));
        };

        rec.onresult = (event) => {
            let interim = '', final = '';
            for (let i = event.resultIndex; i < event.results.length; i++) {
                const t = event.results[i][0].transcript;
                if (event.results[i].isFinal) final += t;
                else interim += t;
            }
            const text = final || interim;
            this.setTranscript(text);

            // Live language detection from interim results
            if (text.length > 3) {
                const detected = this.detectLangFromScript(text);
                if (detected && detected !== this.recognition.lang && detected !== 'en-IN') {
                    // Update badge immediately for feedback
                    this.showLangBadge(detected);
                }
            }
            this.setStatus(final ? 'Got it!' : 'Listening…');
        };

        rec.onend = () => {
            this.isListening = false;
            this.setOrb('processing');
            this.setListenBtn('Speak');
            document.querySelectorAll('.btn-mic').forEach(b => b.classList.remove('listening'));

            const transcript = document.getElementById('voice-transcript')?.textContent?.trim();

            if (!transcript) {
                this.setOrb('idle');
                this.setStatus('No speech detected. Tap mic to try again.');
                return;
            }

            // Detect language from the transcript script
            const scriptLang = this.detectLangFromScript(transcript);
            const recognitionLang = this.recognition.lang;

            if (this.currentLang === 'auto' && scriptLang !== recognitionLang && this.retryAttempt < this.maxRetries) {
                // Re-try recognition with the detected script's language
                this.retryAttempt++;
                this.setStatus(`Detected ${this.LANG_CONFIG[scriptLang]?.name || scriptLang} — re-processing…`);
                this.showLangBadge(scriptLang);
                this.detectedLang = scriptLang;
                this.createRecognition(scriptLang);
                setTimeout(() => {
                    // Use transcript we already have — just update UI and send
                    this.retryAttempt = 0;
                    this.finalizeSpeech(transcript, scriptLang);
                }, 300);
            } else {
                const finalLang = scriptLang || recognitionLang;
                this.detectedLang = finalLang;
                this.showLangBadge(finalLang);
                this.retryAttempt = 0;
                this.finalizeSpeech(transcript, finalLang);
            }
        };

        rec.onerror = (event) => {
            this.isListening = false;
            this.retryAttempt = 0;
            this.setOrb('idle');
            this.setListenBtn('Speak');
            document.querySelectorAll('.btn-mic').forEach(b => b.classList.remove('listening'));
            const msgs = {
                'no-speech':     'No speech heard. Please try again.',
                'audio-capture': 'Microphone not found.',
                'not-allowed':   'Microphone permission denied. Allow mic access.',
                'network':       'Network error during recognition.'
            };
            this.setStatus(msgs[event.error] || ('Error: ' + event.error));
        };
    },

    finalizeSpeech(transcript, detectedLang) {
        const cfg = this.LANG_CONFIG[detectedLang] || this.LANG_CONFIG['en-IN'];
        this.setStatus(`${cfg.name} detected → Sending to Groq AI…`);
        this.showLangBadge(detectedLang);
        this.sendTranscript(transcript, detectedLang);
    },

    sendTranscript(text, detectedLang = 'en-IN') {
        const ctx    = this.currentContext;
        const cfg    = this.LANG_CONFIG[detectedLang] || this.LANG_CONFIG['en-IN'];
        const langPrompt = cfg.prompt;

        // Prefix the message with language instruction for Groq
        const enrichedText = `[RESPOND ONLY IN ${langPrompt.toUpperCase()}] ${text}`;

        const done = () => {
            this.setOrb('idle');
            this.setStatus(`${cfg.flag} Done! Tap mic to ask again.`);
            if (this.ttsEnabled) this.speakLastBotResponse(ctx === 'rights', detectedLang);
        };

        if (ctx === 'ai-assistant') {
            if (window.switchView) window.switchView('ai-assistant');
            sendUserMessage(text); // Show original text (not enriched)
            callClaudeAPI(enrichedText).then(done).catch(done);
        } else {
            if (window.switchView) window.switchView('rights');
            sendRightsUserMessage(text);
            callRightsClaudeAPI(enrichedText).then(done).catch(done);
        }
    },

    speakLastBotResponse(isRights = false, lang = 'en-IN') {
        if (!window.speechSynthesis) return;
        const id = isRights ? 'rights-chat-messages-container' : 'chat-messages-container';
        const container = document.getElementById(id);
        const bubbles = container?.querySelectorAll('.bot-msg .msg-bubble');
        if (!bubbles || !bubbles.length) return;
        const rawText = bubbles[bubbles.length - 1].innerText || '';
        if (!rawText.trim()) return;
        if (window.speechSynthesis.speaking) window.speechSynthesis.cancel();
        const ttsLang = this.LANG_CONFIG[lang]?.ttsLang || lang;
        const utt = new SpeechSynthesisUtterance(rawText.trim().slice(0, 600));
        utt.lang = ttsLang;
        utt.rate = 0.92;
        utt.pitch = 1.05;
        const voices = window.speechSynthesis.getVoices();
        const voice = voices.find(v => v.lang === ttsLang)
                   || voices.find(v => v.lang.startsWith(ttsLang.split('-')[0]));
        if (voice) utt.voice = voice;
        window.speechSynthesis.speak(utt);
    },

    startListening() {
        if (!this.isSupported) {
            alert('Voice input not supported. Please use Chrome or Edge.');
            return;
        }
        if (this.isListening) {
            this.recognition.stop();
            return;
        }
        const lang = this.currentLang === 'auto' ? 'hi-IN' : this.currentLang;
        if (this.recognition.lang !== lang) {
            this.createRecognition(lang);
        }
        this.retryAttempt = 0;
        this.clearLangBadge();
        try { this.recognition.start(); } catch(e) { console.warn('Mic start error:', e); }
    },

    // ── UI helpers ────────────────────────────────────────────────────────────
    setStatus(msg) {
        const el = document.getElementById('voice-status-text');
        if (el) el.textContent = msg;
    },
    setTranscript(msg) {
        const el = document.getElementById('voice-transcript');
        if (el) el.textContent = msg;
    },
    clearTranscript() {
        const el = document.getElementById('voice-transcript');
        if (el) el.textContent = '';
    },
    setOrb(state) {
        const orb = document.getElementById('voice-orb');
        if (!orb) return;
        orb.classList.remove('listening', 'processing');
        if (state === 'listening' || state === 'processing') orb.classList.add(state);
    },
    setListenBtn(label) {
        const btn = document.getElementById('btn-voice-listen');
        if (!btn) return;
        btn.classList.toggle('listening', label === 'Stop');
        const span = btn.querySelector('span');
        if (span) span.textContent = label;
    },
    showLangBadge(lang) {
        const cfg = this.LANG_CONFIG[lang];
        if (!cfg) return;
        let badge = document.getElementById('voice-lang-badge');
        if (!badge) {
            badge = document.createElement('div');
            badge.id = 'voice-lang-badge';
            badge.className = 'voice-lang-badge';
            const container = document.querySelector('.voice-orb-container');
            if (container) container.appendChild(badge);
        }
        badge.textContent = `${cfg.flag} ${cfg.name}`;
        badge.style.opacity = '1';
    },
    clearLangBadge() {
        const badge = document.getElementById('voice-lang-badge');
        if (badge) badge.style.opacity = '0';
    },

    setupUIHandlers() {
        const floatingBtn = document.getElementById('btn-floating-voice');
        const overlay     = document.getElementById('voice-overlay');

        floatingBtn?.addEventListener('click', () => {
            overlay?.classList.remove('hidden');
            floatingBtn.classList.add('active');
        });

        document.getElementById('btn-voice-close')?.addEventListener('click', () => {
            overlay?.classList.add('hidden');
            floatingBtn?.classList.remove('active');
            if (this.isListening) this.recognition.stop();
            if (window.speechSynthesis?.speaking) window.speechSynthesis.cancel();
        });

        document.getElementById('btn-voice-listen')?.addEventListener('click', () => {
            this.startListening();
        });

        document.getElementById('btn-voice-chat')?.addEventListener('click', () => {
            this.currentContext = 'ai-assistant';
            const sel = document.getElementById('voice-context-select');
            if (sel) sel.value = 'ai-assistant';
            this.startListening();
        });

        document.getElementById('btn-voice-rights-chat')?.addEventListener('click', () => {
            this.currentContext = 'rights';
            const sel = document.getElementById('voice-context-select');
            if (sel) sel.value = 'rights';
            this.startListening();
        });

        const ttsBtn = document.getElementById('btn-voice-tts-toggle');
        ttsBtn?.addEventListener('click', () => {
            this.ttsEnabled = !this.ttsEnabled;
            ttsBtn.classList.toggle('tts-on', this.ttsEnabled);
            ttsBtn.querySelector('span').textContent = this.ttsEnabled ? 'Voice ON' : 'AI Voice';
        });

        document.getElementById('voice-lang-select')?.addEventListener('change', (e) => {
            this.currentLang = e.target.value;
            if (this.currentLang !== 'auto') {
                this.detectedLang = this.currentLang;
                this.createRecognition(this.currentLang);
            }
        });

        document.getElementById('voice-context-select')?.addEventListener('change', (e) => {
            this.currentContext = e.target.value;
        });
    }
};

// Boot voice assistant after DOM loads
window.addEventListener('DOMContentLoaded', () => {
    setTimeout(() => voiceAssistant.init(), 600);
});
function showGpsMsg(text, type = 'info') {
    gpsStatusMsg.textContent = text;
    gpsStatusMsg.className = `gps-status ${type}`;
    gpsStatusMsg.classList.remove('hidden');
    if (type === 'success' || type === 'error') {
        setTimeout(() => gpsStatusMsg.classList.add('hidden'), 4000);
    }
}

function showDbStatus(online) {
    if (online) {
        dbStatusText.textContent = 'Cloud Sync';
        dbStatusDot.className = 'status-dot green';
        dbStatusDot.style.backgroundColor = '';
        dbStatusDot.style.boxShadow = '';
    } else {
        dbStatusText.textContent = 'Local Cache (Offline)';
        dbStatusDot.className = 'status-dot pulsing warning';
        dbStatusDot.style.backgroundColor = 'var(--warning)';
        dbStatusDot.style.boxShadow = '0 0 8px var(--warning)';
    }
}

// ── Offline Mode ───────────────────────────────────────────────────────────
function toggleOfflineMode() {
    appState.isOffline = toggleOffline.checked;
    showDbStatus(!appState.isOffline);
    offlineBanner.classList.toggle('hidden', !appState.isOffline);
    if (appState.isOffline) {
        addBotMessage('<strong>Offline Mode Activated:</strong> App now uses local IndexedDB cache. All fine lookups, law codex, and the challan calculator work without internet. AI responses will use built-in knowledge only.');
    } else {
        addBotMessage('<strong>Online Mode Restored:</strong> AI assistant now connects to Groq API for real-time, ultra-fast legal analysis.');
    }
}

// ── Challan Calculator ─────────────────────────────────────────────────────
async function recalculateChallan() {
    const countryData = legalDatabase[appState.country];
    const stateData   = countryData.states[appState.state];
    const violKey     = selectViolation.value;

    if (!violKey || !stateData || !stateData.violations[violKey]) {
        calcPlaceholder.classList.remove('hidden');
        calcResultDetails.classList.add('hidden');
        return;
    }

    let violation = stateData.violations[violKey];

    // If offline, try IndexedDB first
    if (appState.isOffline && appState.dbReady) {
        const offlineData = await getFromOfflineDB(appState.country, appState.state, violKey);
        if (offlineData) violation = offlineData;
    }

    const modifier        = violation.vehicleModifiers[appState.vehicleType] || 1.0;
    const baseCalculated  = Math.round(violation.baseFine * modifier);
    const stateCalculated = violation.stateAdd;
    const cityCompounding = violation.localCompounding[appState.city] || 0;
    const total           = baseCalculated + stateCalculated + cityCompounding;
    const symbol          = countryData.currency;

    calcPlaceholder.classList.add('hidden');
    calcResultDetails.classList.remove('hidden');
    calcTotalValue.textContent    = `${symbol}${total.toLocaleString()}`;
    calcBaseValue.textContent     = `${symbol}${baseCalculated.toLocaleString()} (× ${modifier} vehicle modifier)`;
    calcStateLabel.textContent    = `${stateData.name} State/Regional Addition:`;
    calcStateValue.textContent    = `+${symbol}${stateCalculated.toLocaleString()}`;
    calcCompoundValue.textContent = `${symbol}${cityCompounding.toLocaleString()} (${appState.city} local fee)`;
    calcLegalClause.innerHTML     = `<strong>Section:</strong> ${violation.code} — <em>${violation.name}</em>`;
    calcActionAlert.textContent   = violation.warning;
}

// ── Law Explorer ───────────────────────────────────────────────────────────
function renderLawExplorer() {
    const search   = explorerSearch.value.toLowerCase();
    const category = explorerFilterCategory.value;
    const symbol   = legalDatabase[appState.country].currency;
    const stateData = legalDatabase[appState.country].states[appState.state];

    explorerTableBody.innerHTML = '';

    Object.keys(stateData.violations).forEach(key => {
        const v = stateData.violations[key];
        const matchesSearch   = v.name.toLowerCase().includes(search) || v.code.toLowerCase().includes(search) || v.explanation.toLowerCase().includes(search);
        const matchesCategory = category === 'all' || v.category === category;

        if (matchesSearch && matchesCategory) {
            const local = v.localCompounding[appState.city] || 0;
            const total = v.baseFine + v.stateAdd + local;
            const tr = document.createElement('tr');
            tr.innerHTML = `
                <td><strong>${v.code}</strong></td>
                <td>
                    <div class="table-violation-title">${v.name}</div>
                    <div style="font-size:0.76rem;color:var(--text-secondary);margin-top:4px">${v.explanation}</div>
                </td>
                <td><span class="badge badge-${v.category.toLowerCase()}">${v.category}</span></td>
                <td>${symbol}${v.baseFine.toLocaleString()}</td>
                <td class="text-accent">+${symbol}${v.stateAdd.toLocaleString()}</td>
                <td>+${symbol}${local.toLocaleString()}</td>
                <td><strong>${symbol}${total.toLocaleString()}</strong></td>
                <td style="display:flex; gap:6px; align-items:center;">
                    <button class="suggest-chip" onclick="triggerCalculatorFor('${key}')" style="padding:4px 10px;font-size:0.7rem;border-color:var(--accent)">Calculate</button>
                    <button class="suggest-chip" onclick="triggerSimplifierModalForViolation('${key}')" style="padding:4px 10px;font-size:0.7rem;border-color:#34d399;color:#34d399">Simplify</button>
                </td>
            `;
            explorerTableBody.appendChild(tr);
        }
    });

    if (!explorerTableBody.children.length) {
        explorerTableBody.innerHTML = `<tr><td colspan="8" style="text-align:center;color:var(--text-muted);padding:30px">No violations match your search criteria.</td></tr>`;
    }
}

window.triggerCalculatorFor = (key) => {
    selectViolation.value = key;
    recalculateChallan();
    document.querySelector('.panel-calculator').scrollIntoView({ behavior: 'smooth' });
};

window.triggerSimplifierModalForViolation = (key) => {
    triggerSimplifierModal('violation', key);
};

// ── AI Chatbot (Claude API) ────────────────────────────────────────────────
function handleUserSendMessage() {
    const text = chatInput.value.trim();
    if (!text) return;
    sendUserMessage(text);
    chatInput.value = '';
    callClaudeAPI(text);
}

function sendUserMessage(text) {
    const time = new Date().toLocaleTimeString([], { hour:'2-digit', minute:'2-digit' });
    chatMessagesContainer.insertAdjacentHTML('beforeend', `
        <div class="msg user-msg">
            <div class="msg-bubble">${escapeHtml(text)}</div>
            <span class="msg-time">${time}</span>
        </div>`);
    scrollToBottom();
}

function addBotMessage(html) {
    const time = new Date().toLocaleTimeString([], { hour:'2-digit', minute:'2-digit' });
    chatMessagesContainer.insertAdjacentHTML('beforeend', `
        <div class="msg bot-msg">
            <div class="msg-bubble">${html}</div>
            <span class="msg-time">${time}</span>
        </div>`);
    scrollToBottom();
}

function scrollToBottom() {
    chatMessagesContainer.scrollTop = chatMessagesContainer.scrollHeight;
}

function escapeHtml(str) {
    return str.replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;');
}

async function callClaudeAPI(userText) {
    // Add user message to history
    appState.chatHistory.push({ role: 'user', content: userText });

    // Show typing indicator
    const indicatorId = 'typing-' + Date.now();
    chatMessagesContainer.insertAdjacentHTML('beforeend', `
        <div class="msg bot-msg" id="${indicatorId}">
            <div class="msg-bubble">
                <div class="typing-indicator">
                    <span class="typing-dot"></span><span class="typing-dot"></span><span class="typing-dot"></span>
                </div>
            </div>
        </div>`);
    scrollToBottom();

    const removeTyping = () => {
        const el = document.getElementById(indicatorId);
        if (el) el.remove();
    };

    // Check for simplification query first
    const simplResponse = checkForSimplificationQuery(userText);
    if (simplResponse) {
        setTimeout(() => {
            removeTyping();
            addBotMessage(simplResponse);
            appState.chatHistory.push({ role: 'assistant', content: simplResponse });
        }, 500);
        return;
    }

    // If no API key or offline mode, use fallback
    if (!appState.apiKey || appState.isOffline) {
        setTimeout(() => {
            removeTyping();
            const response = localFallbackResponse(userText);
            addBotMessage(response);
            appState.chatHistory.push({ role: 'assistant', content: response });
        }, 600 + Math.random() * 500);
        return;
    }

    // Build legal context for the system prompt
    const stateData = legalDatabase[appState.country].states[appState.state];
    const country   = legalDatabase[appState.country];
    const violationsSummary = Object.entries(stateData.violations).map(([key, v]) => {
        const local = v.localCompounding[appState.city] || 0;
        const total = v.baseFine + v.stateAdd + local;
        return `- ${v.name} (${v.code}): Base ${country.currency}${v.baseFine}, State +${country.currency}${v.stateAdd}, Local +${country.currency}${local} = Total ${country.currency}${total}. Warning: ${v.warning}`;
    }).join('\n');

    const systemPrompt = `You are DriveLegal AI, an expert traffic law assistant. You provide accurate, location-specific information about traffic regulations, fines, and driver rights.

CURRENT USER LOCATION: ${appState.city}, ${stateData.name}, ${appState.country}
LEGAL FRAMEWORK: ${country.legalFramework}
STATE/REGION RULES: ${stateData.stateAddition}
VEHICLE TYPE: ${appState.vehicleType}
CURRENCY: ${country.currency} (${country.currencyCode})

CURRENT LOCATION VIOLATION DATABASE:
${violationsSummary}

INSTRUCTIONS:
1. Answer questions about traffic laws, fines, driver rights for the user's location
2. Always cite the specific section code (e.g., MVA §183, CVC 22350)
3. Be precise about fine amounts, using the database above
4. Mention local compounding fees specific to ${appState.city}
5. Warn about enforcement nuances and driver rights
6. If asked about a different location, clarify you're set to ${appState.city}
7. Format with bullet points and bold for key facts. Use HTML for formatting (bold=<strong>, italic=<em>, br=<br>)
8. Keep responses concise but comprehensive
9. Always include enforcement warnings at the end`;

    // Build messages array for Groq (OpenAI-compatible format)
    const groqMessages = [
        { role: 'system', content: systemPrompt },
        ...appState.chatHistory.slice(-10)
    ];

    try {
        const response = await fetch('https://api.groq.com/openai/v1/chat/completions', {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                'Authorization': `Bearer ${appState.apiKey}`
            },
            body: JSON.stringify({
                model: appState.groqModel,
                max_tokens: 800,
                messages: groqMessages
            })
        });

        removeTyping();

        if (!response.ok) {
            const err = await response.json().catch(() => ({}));
            if (response.status === 401) {
                addBotMessage('<strong>API Key Invalid.</strong> Click the settings icon to update your Groq API key.');
            } else {
                addBotMessage(`API Error (${response.status}): ${err.error?.message || 'Unknown error'}. Using local response instead.<br><br>${localFallbackResponse(userText)}`);
            }
            return;
        }

        const data = await response.json();
        const aiText = data.choices?.[0]?.message?.content || 'No response received.';
        addBotMessage(aiText);
        appState.chatHistory.push({ role: 'assistant', content: aiText });

    } catch (err) {
        removeTyping();
        console.error('Groq API error:', err);
        addBotMessage(`<strong>Connection Error.</strong> ${err.message.includes('Failed to fetch') ? 'Check your internet connection or API key.' : err.message}<br><br>${localFallbackResponse(userText)}`);
    }
}

// Local fallback (keyword-based, used when offline or no API key)
function localFallbackResponse(userText) {
    const query = userText.toLowerCase();
    const stateData = legalDatabase[appState.country]?.states[appState.state];
    if (!stateData || !stateData.violations) {
        return `I'm currently offline. Please select your country/state in the location panel to get local traffic law information.`;
    }
    const symbol    = legalDatabase[appState.country].currency || '₹';
    const stateName = stateData.name;
    const v = (key) => stateData.violations[key];
    const total = (key) => {
        const viol = v(key);
        if (!viol) return 0;
        return viol.baseFine + viol.stateAdd + (viol.localCompounding[appState.city] || 0);
    };

    if (query.match(/speed|fast|mph|km|over.*limit/)) {
        const viol = v('speeding');
        return `<strong>Speeding in ${appState.city}:</strong><br>• Law: <strong>${viol.code}</strong><br>• Base fine: <strong>${symbol}${viol.baseFine.toLocaleString()}</strong><br>• State addition: <strong>+${symbol}${viol.stateAdd.toLocaleString()}</strong><br>• Local compounding fee: <strong>+${symbol}${(viol.localCompounding[appState.city]||0).toLocaleString()}</strong><br>• <strong>Total: ${symbol}${total('speeding').toLocaleString()}</strong><br><br>Warning: ${viol.warning}`;
    }
    if (query.match(/helmet|seatbelt|belt|safety gear/)) {
        const viol = v('safety');
        return `<strong>Safety Gear Offenses in ${appState.city}:</strong><br>• Law: <strong>${viol.code}</strong><br>• Compounded Fine: <strong>${symbol}${total('safety').toLocaleString()}</strong><br><br>${viol.explanation}<br><br>Warning: ${viol.warning}`;
    }
    if (query.match(/licen|permit|dl\b|expired.*license|without.*license/)) {
        const viol = v('license');
        return `<strong>License Rules in ${appState.city}:</strong><br>• Law: <strong>${viol.code}</strong><br>• Total Penalty: <strong>${symbol}${total('license').toLocaleString()}</strong><br><br>${viol.explanation}<br><br>Warning: ${viol.warning}`;
    }
    if (query.match(/drunk|drink|alcohol|dui|dwi|intoxicat|bac/)) {
        const viol = v('substances');
        return `<strong>Drink Driving Penalty (${stateName}):</strong><br>• Law: <strong>${viol.code}</strong><br>• Total Fine: <strong>${symbol}${total('substances').toLocaleString()}</strong><br><br>${viol.clause}<br><br>Warning: ${viol.warning}`;
    }
    if (query.match(/puc|pollution|smog|emission|smoke|exhaust/)) {
        const viol = v('environmental');
        return `<strong>Emissions Compliance in ${appState.city}:</strong><br>• Law: <strong>${viol.code}</strong><br>• Total Fine: <strong>${symbol}${total('environmental').toLocaleString()}</strong><br><br>${viol.explanation}<br><br>Warning: ${viol.warning}`;
    }
    if (query.match(/mobile|phone|handheld|texting/)) {
        const viol = v('mobile');
        return `<strong>Mobile Phone Violations in ${appState.city}:</strong><br>• Law: <strong>${viol.code}</strong><br>• Total Fine: <strong>${symbol}${total('mobile').toLocaleString()}</strong><br><br>${viol.explanation}<br><br>Warning: ${viol.warning}`;
    }
    if (query.match(/park|parking|tow|no park/)) {
        const viol = v('parking');
        return `<strong>Parking Rules in ${appState.city}:</strong><br>• Law: <strong>${viol.code}</strong><br>• Total Fine: <strong>${symbol}${total('parking').toLocaleString()}</strong><br><br>${viol.explanation}<br><br>Warning: ${viol.warning}`;
    }
    if (query.match(/seize|confiscate|impound|take.*license|can.*officer/)) {
        return `<strong>Can an officer seize your license in ${appState.city}?</strong><br><br>Under most jurisdictions:<br>• Officers can <strong>request to see</strong> your license but cannot permanently confiscate it on the spot<br>• In India: Digital licenses via DigiLocker/mParivahan are legally valid<br>• Licenses may be <strong>physically held</strong> by a court during suspension<br>• In the US/UK/AU: Officers issue a citation; your license stays with you<br>• <strong>UAE:</strong> Traffic Police can issue immediate suspension orders<br><br>Warning: Always ask for an official receipt if any document is taken.`;
    }
    if (query.match(/hi|hello|hey|help/)) {
        return `Hello! I'm your <strong>DriveLegal AI assistant</strong> powered by <strong>Groq AI</strong>.<br><br>Ask me about:<br>• Speeding fines in ${appState.city}<br>• Helmet / seatbelt penalties<br>• Drunk driving limits<br>• Mobile phone violations<br>• Parking rules<br>• Driver rights during traffic stops<br><br>I'm powered by Groq's ultra-fast LLM for real-time legal analysis!`;
    }
    return `I searched the <strong>${stateName} Traffic Codex</strong> but couldn't find an exact match for your query.<br><br>Try keywords like: <strong>speeding, helmet, seatbelt, license, drunk driving, emissions, mobile phone, parking</strong>.<br><br>I'm powered by <strong>Groq AI</strong> for real-time legal analysis — just ask your question naturally!`;
}

// ── Travel Assistant Helper Functions ──────────────────────────────────────
function populateTravelDropdowns() {
    const fromSelect = document.getElementById('travel-from');
    const toSelect = document.getElementById('travel-to');
    
    fromSelect.innerHTML = '';
    toSelect.innerHTML = '';
    
    const countryNames = {
        IND: 'India', USA: 'United States', GBR: 'United Kingdom',
        AUS: 'Australia', SGP: 'Singapore', ARE: 'UAE', NPL: 'Nepal', BTN: 'Bhutan'
    };

    // Country flag emojis for visual clarity
    const countryFlags = {
        IND: '', USA: '', GBR: '',
        AUS: '', SGP: '', ARE: '', NPL: '', BTN: ''
    };
    
    Object.keys(legalDatabase).forEach(countryCode => {
        const country = legalDatabase[countryCode];
        const flag = countryFlags[countryCode] || '';
        const optgroupFrom = document.createElement('optgroup');
        optgroupFrom.label = `${flag} ${countryNames[countryCode] || countryCode}`;
        
        const optgroupTo = document.createElement('optgroup');
        optgroupTo.label = `${flag} ${countryNames[countryCode] || countryCode}`;
        
        Object.keys(country.states).forEach(stateCode => {
            const state = country.states[stateCode];
            state.cities.forEach(cityName => {
                // Use | as safe separator (cities won't have |)
                const safeVal = `${countryCode}|${stateCode}|${cityName}`;

                const optFrom = document.createElement('option');
                optFrom.value = safeVal;
                optFrom.textContent = `${cityName}, ${state.name}`;
                optgroupFrom.appendChild(optFrom);
                
                const optTo = document.createElement('option');
                optTo.value = safeVal;
                optTo.textContent = `${cityName}, ${state.name}`;
                optgroupTo.appendChild(optTo);
            });
        });
        
        fromSelect.appendChild(optgroupFrom);
        toSelect.appendChild(optgroupTo);
    });
    
    // Default: Chennai → Kochi
    fromSelect.value = 'IND|TN|Chennai';
    toSelect.value   = 'IND|KL|Kochi';
}

function swapTravelLocations() {
    const fromSelect = document.getElementById('travel-from');
    const toSelect = document.getElementById('travel-to');
    const temp = fromSelect.value;
    fromSelect.value = toSelect.value;
    toSelect.value = temp;
    compareTravelRules();
}

async function generateTravelAISummary(fromDetails, toDetails) {
    const summaryEl = document.getElementById('travel-ai-summary');
    summaryEl.innerHTML = `
        <div class="ai-summary-label">AI Travel Advisory</div>
        <div class="typing-indicator" style="justify-content:flex-start;padding:6px 0">
            <span class="typing-dot"></span><span class="typing-dot"></span><span class="typing-dot"></span>
        </div>`;
    
    const fromName = `${fromDetails.city}, ${fromDetails.stateName}`;
    const toName   = `${toDetails.city}, ${toDetails.stateName}`;
    
    const prompt = `Generate a concise 2-3 sentence practical driving travel advisory for a driver going from ${fromName} (${fromDetails.countryName}) to ${toName} (${toDetails.countryName}). Highlight the most critical differences in speed limits, enforcement, required documents, and any unique local rules. Keep it actionable and helpful. Plain text only, no HTML.`;
    
    if (!appState.apiKey || appState.isOffline) {
        let localSummary;
        if (fromDetails.state === 'TN' && toDetails.state === 'KL') {
            localSummary = `Before driving from <strong>Tamil Nadu</strong> to <strong>Kerala</strong>, be aware that Kerala has stricter AI enforcement cameras (seatbelt/helmet) and lower highway speed limits (70 km/h). Carry your DL, RC Book, Insurance, and valid PUC Certificate.`;
        } else if (fromDetails.country !== toDetails.country) {
            localSummary = `Traveling from <strong>${fromDetails.countryName}</strong> to <strong>${toDetails.countryName}</strong> involves crossing international borders. Ensure you have valid passport, International Driving Permit (IDP), border permits, and complete customs clearance before departure.`;
        } else {
            localSummary = `Before driving from <strong>${fromDetails.stateName}</strong> to <strong>${toDetails.stateName}</strong>, carry all required documents (DL, RC, Insurance, PUC) and be mindful of differing speed limits and traffic enforcement styles.`;
        }
        setTimeout(() => {
            summaryEl.innerHTML = `<div class="ai-summary-label">Travel Advisory</div>${localSummary}`;
        }, 500);
        return;
    }
    
    try {
        const response = await fetch('https://api.groq.com/openai/v1/chat/completions', {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                'Authorization': `Bearer ${appState.apiKey}`
            },
            body: JSON.stringify({
                model: appState.groqModel,
                max_tokens: 250,
                messages: [
                    { role: 'system', content: 'You are a concise driving travel advisor. Give 2-3 sentence practical tips for drivers crossing regions. Plain text only, no HTML tags.' },
                    { role: 'user', content: prompt }
                ]
            })
        });
        
        if (!response.ok) throw new Error('Groq API error: ' + response.status);
        const data = await response.json();
        const aiText = data.choices?.[0]?.message?.content || 'Safe travels!';
        summaryEl.innerHTML = `<div class="ai-summary-label">AI Travel Advisory (Groq)</div>${aiText}`;
    } catch (err) {
        console.warn('Travel AI summary error:', err.message);
        summaryEl.innerHTML = `<div class="ai-summary-label">Travel Advisory</div>Before driving from <strong>${fromDetails.stateName}</strong> to <strong>${toDetails.stateName}</strong>, carry all required documents and be mindful of local speed limits and enforcement policies.`;
    }
}

function compareTravelRules() {
    try {
    const fromVal = document.getElementById('travel-from').value;
    const toVal   = document.getElementById('travel-to').value;
    
    if (!fromVal || !toVal) return;
    
    // Safe parse: values use | as separator
    const [fromC, fromS, ...fromCityParts] = fromVal.split('|');
    const fromCity = fromCityParts.join('|');

    const [toC, toS, ...toCityParts] = toVal.split('|');
    const toCity = toCityParts.join('|');
    
    const fromCountry = legalDatabase[fromC];
    const fromState   = fromCountry?.states[fromS];
    
    const toCountry = legalDatabase[toC];
    const toState   = toCountry?.states[toS];

    if (!fromState || !toState) {
        console.error('Travel compare: state not found', { fromC, fromS, toC, toS });
        return;
    }
    
    const countryNames = {IND:'India',USA:'USA',GBR:'UK',AUS:'Australia',SGP:'Singapore',ARE:'UAE',NPL:'Nepal',BTN:'Bhutan'};
    
    const fromDetails = {
        country: fromC,
        state: fromS,
        city: fromCity,
        stateName: fromState.name,
        countryName: countryNames[fromC],
        currency: fromCountry.currency,
        framework: fromCountry.legalFramework,
        addition: fromState.stateAddition
    };
    
    const toDetails = {
        country: toC,
        state: toS,
        city: toCity,
        stateName: toState.name,
        countryName: countryNames[toC],
        currency: toCountry.currency,
        framework: toCountry.legalFramework,
        addition: toState.stateAddition
    };
    
    document.getElementById('travel-result-box').classList.remove('hidden');
    
    document.getElementById('loc-from-details').innerHTML = `
        <h5>From: ${fromDetails.city}</h5>
        <div class="detail-item">
            <span class="detail-label">State / Region</span>
            <span class="detail-value">${fromDetails.stateName} (${fromDetails.countryName})</span>
        </div>
        <div class="detail-item">
            <span class="detail-label">Legal Framework</span>
            <span class="detail-value">${fromDetails.framework}</span>
        </div>
        <div class="detail-item">
            <span class="detail-label">Currency</span>
            <span class="detail-value">${fromDetails.currency} (${fromCountry.currencyCode})</span>
        </div>
    `;
    
    document.getElementById('loc-to-details').innerHTML = `
        <h5>To: ${toDetails.city}</h5>
        <div class="detail-item">
            <span class="detail-label">State / Region</span>
            <span class="detail-value">${toDetails.stateName} (${toDetails.countryName})</span>
        </div>
        <div class="detail-item">
            <span class="detail-label">Legal Framework</span>
            <span class="detail-value">${toDetails.framework}</span>
        </div>
        <div class="detail-item">
            <span class="detail-label">Currency</span>
            <span class="detail-value">${toDetails.currency} (${toCountry.currencyCode})</span>
        </div>
    `;
    
    const fromSpeed = travelRules[fromC]?.states[fromS]?.speedLimit || 'Check local signs';
    const toSpeed = travelRules[toC]?.states[toS]?.speedLimit || 'Check local signs';
    document.getElementById('comp-speed-from').innerHTML = `<strong>${fromDetails.stateName}:</strong> ${fromSpeed}`;
    document.getElementById('comp-speed-to').innerHTML = `<strong>${toDetails.stateName}:</strong> ${toSpeed}`;
    
    const fromHelmet = travelRules[fromC]?.helmetRule || 'Mandatory';
    const toHelmet = travelRules[toC]?.helmetRule || 'Mandatory';
    document.getElementById('comp-helmet-from').textContent = fromHelmet;
    document.getElementById('comp-helmet-to').textContent = toHelmet;
    
    const fromSeatbelt = travelRules[fromC]?.seatbeltRule || 'Mandatory';
    const toSeatbelt = travelRules[toC]?.seatbeltRule || 'Mandatory';
    document.getElementById('comp-seatbelt-from').textContent = fromSeatbelt;
    document.getElementById('comp-seatbelt-to').textContent = toSeatbelt;
    
    // Real BAC limits per country
    const bacLimits = {
        IND: '0.03% (30mg/100ml blood)',
        USA: '0.08% (0.04% commercial)',
        GBR: '0.08% England/Wales; 0.05% Scotland',
        AUS: '0.05% (0.00% P-plates)',
        SGP: '0.08% (80mg/100ml)',
        ARE: '0.00% — Zero Tolerance',
        NPL: '0.00% — Zero Tolerance',
        BTN: '0.08%'
    };
    const fromBac = bacLimits[fromC] || 'Check local regulations';
    const toBac   = bacLimits[toC]   || 'Check local regulations';

    const fromSubstances = fromState.violations?.substances;
    const toSubstances   = toState.violations?.substances;
    const fromDrunkFine  = fromSubstances
        ? `${fromCountry.currency}${(fromSubstances.baseFine + fromSubstances.stateAdd).toLocaleString()}`
        : 'Varies';
    const toDrunkFine = toSubstances
        ? `${toCountry.currency}${(toSubstances.baseFine + toSubstances.stateAdd).toLocaleString()}`
        : 'Varies';
    document.getElementById('comp-drunk-from').innerHTML = `BAC Limit: <strong>${fromBac}</strong><br>Fine: <strong>${fromDrunkFine}</strong>`;
    document.getElementById('comp-drunk-to').innerHTML   = `BAC Limit: <strong>${toBac}</strong><br>Fine: <strong>${toDrunkFine}</strong>`;
    
    const fromMobile = travelRules[fromC]?.mobileRule || 'Prohibited';
    const toMobile = travelRules[toC]?.mobileRule || 'Prohibited';
    document.getElementById('comp-mobile-from').textContent = fromMobile;
    document.getElementById('comp-mobile-to').textContent = toMobile;
    
    const fromDocs = travelRules[fromC]?.documents || [];
    const toDocs = travelRules[toC]?.documents || [];
    document.getElementById('comp-docs-from').innerHTML = fromDocs.map(d => `- ${d}`).join('<br>');
    document.getElementById('comp-docs-to').innerHTML = toDocs.map(d => `- ${d}`).join('<br>');
    
    const fromEmergency = travelRules[fromC]?.emergency || {};
    const toEmergency = travelRules[toC]?.emergency || {};
    document.getElementById('comp-emergency-from').innerHTML = `Police: <strong>${fromEmergency.police || '112'}</strong><br>Ambulance: <strong>${fromEmergency.ambulance || '108'}</strong>`;
    document.getElementById('comp-emergency-to').innerHTML = `Police: <strong>${toEmergency.police || '112'}</strong><br>Ambulance: <strong>${toEmergency.ambulance || '108'}</strong>`;
    
    const fromEnforce = travelRules[fromC]?.states[fromS]?.enforcement || 'Manual and camera checking';
    const toEnforce = travelRules[toC]?.states[toS]?.enforcement || 'Manual and camera checking';
    document.getElementById('comp-enforcement-from').textContent = fromEnforce;
    document.getElementById('comp-enforcement-to').textContent = toEnforce;
    
    document.getElementById('tips-from-name').textContent = fromDetails.stateName;
    document.getElementById('tips-to-name').textContent = toDetails.stateName;
    
    const fromTips = travelRules[fromC]?.states[fromS]?.tips || [];
    const toTips = travelRules[toC]?.states[toS]?.tips || [];
    
    document.getElementById('tips-from-list').innerHTML = fromTips.map(t => `<li>${t}</li>`).join('');
    document.getElementById('tips-to-list').innerHTML = toTips.map(t => `<li>${t}</li>`).join('');
    
    generateTravelAISummary(fromDetails, toDetails);
    } catch (err) {
        console.error('compareTravelRules error:', err);
    }
}

// ── View Router Engine (Sidebar SPA Switcher) ──────────────────────────────
function setupSidebarRouter() {
    const navItems = document.querySelectorAll('.nav-item');
    const viewSections = document.querySelectorAll('.view-section');
    const currentViewTitle = document.getElementById('current-view-title');
    const sidebar = document.getElementById('sidebar');
    const btnSidebarToggle = document.getElementById('btn-sidebar-toggle');
    const btnSidebarClose = document.getElementById('btn-sidebar-close');
    
    window.switchView = (viewId) => {
        navItems.forEach(item => {
            if (item.getAttribute('data-view') === viewId) {
                item.classList.add('active');
            } else {
                item.classList.remove('active');
            }
        });
        
        viewSections.forEach(section => {
            if (section.id === `view-${viewId}`) {
                section.classList.remove('hidden');
            } else {
                section.classList.add('hidden');
            }
        });
        
        const viewTitles = {
            'dashboard': 'Dashboard Overview',
            'ai-assistant': 'DriveLegal AI Assistant',
            'geofenced-lookup': 'Geo-Fenced Local Fees',
            'calculator': 'Fine & Challan Calculator',
            'explorer': 'Location Traffic Codex',
            'travel': 'Travel & Driving Rules',
            'signs': 'Traffic Sign Recognition',
            'rights': 'Citizen Rights Assistant',
            'settings': 'System Settings'
        };
        currentViewTitle.textContent = viewTitles[viewId] || 'DriveLegal';
        
        document.querySelector('.main-content').scrollTop = 0;
        
        if (window.innerWidth <= 1024) {
            sidebar.classList.remove('open');
        }
    };
    
    navItems.forEach(item => {
        item.addEventListener('click', () => {
            const viewId = item.getAttribute('data-view');
            switchView(viewId);
        });
    });
    
    if (btnSidebarToggle) {
        btnSidebarToggle.addEventListener('click', () => {
            sidebar.classList.add('open');
        });
    }
    
    if (btnSidebarClose) {
        btnSidebarClose.addEventListener('click', () => {
            sidebar.classList.remove('open');
        });
    }
    
    switchView('dashboard');
}

// ── Traffic Sign Recognition Simulator ────────────────────────────────────
const signData = {
    'speed-limit-50': {
        title: 'Speed Limit 50',
        code: 'Motor Vehicles Act §183(1) / CVC 22350',
        badge: 'Regulatory Sign',
        meaning: 'Legally restricts vehicular speed to a maximum of 50 km/h (or mph depending on country). Moving above this limit triggers immediate traffic penalties.',
        fine: 'Base fine: ₹1,000 / $100 LMV. Repeated violations result in automatic 3-month license suspension.',
        warning: 'Enforced strictly via automated speed cameras and radar units.'
    },
    'stop': {
        title: 'Stop Sign',
        code: 'Motor Vehicles Act §122 / CVC 22400',
        badge: 'Regulatory Sign',
        meaning: 'Requires vehicles to make a complete stop at the stop line before proceeding, giving way to pedestrians and cross traffic.',
        fine: 'Base fine: ₹500 / $150. Falsely rolling past a Stop sign triggers immediate dangerous driving points.',
        warning: 'Monitored at busy urban intersections and school crossings.'
    },
    'no-entry': {
        title: 'No Entry',
        code: 'Motor Vehicles Act §119 / CVC 21461',
        badge: 'Prohibitory Sign',
        meaning: 'Indicates a one-way road or closed street. Vehicles are completely prohibited from driving beyond this point.',
        fine: 'Base fine: ₹2,000 / $250. Violating one-way rules is highly dangerous and carries severe court points.',
        warning: 'Frequently placed at highway exit ramps and historical city zones.'
    },
    'no-parking': {
        title: 'No Parking',
        code: 'Motor Vehicles Act §122 / CVC 22500',
        badge: 'Prohibitory Sign',
        meaning: 'Prohibits vehicles from parking or stopping on this segment of the road, keeping the lane open for active emergency or standard traffic flow.',
        fine: 'Base fine: ₹500 / $65. Vehicle is subject to immediate towing with separate towing charges.',
        warning: 'BMC/municipal rangers patrol hourly with towing trucks.'
    }
};

function setupSignRecognition() {
    const dropzone = document.getElementById('sign-drop-zone');
    const fileInput = document.getElementById('sign-file-input');
    const resultsBox = document.getElementById('sign-results-box');
    const overlay = document.getElementById('sign-scanning-overlay');
    const report = document.getElementById('sign-report-content');
    const presetChips = document.querySelectorAll('.sign-preset-chip');
    
    const triggerScan = (signKey) => {
        resultsBox.classList.remove('hidden');
        overlay.classList.remove('hidden');
        report.classList.add('hidden');
        
        setTimeout(() => {
            overlay.classList.add('hidden');
            report.classList.remove('hidden');
            
            const data = signData[signKey] || signData['stop'];
            
            document.getElementById('sign-report-title').textContent = data.title;
            document.getElementById('sign-report-code').textContent = data.code;
            document.getElementById('sign-report-badge').textContent = data.badge;
            document.getElementById('sign-report-meaning').textContent = data.meaning;
            document.getElementById('sign-report-fine').textContent = data.fine;
            document.getElementById('sign-report-warning').textContent = data.warning;
            
            const visualEl = document.getElementById('sign-report-visual');
            visualEl.className = 'sign-visual';
            
            if (signKey === 'speed-limit-50') {
                visualEl.innerHTML = '<span class="preset-sign-graphic red-circle" style="width: 70px; height: 70px;">50</span>';
            } else if (signKey === 'stop') {
                visualEl.innerHTML = '<span class="preset-sign-graphic stop-octagon" style="width: 70px; height: 70px; font-size: 1.1rem; padding-top: 18px; text-align: center;">STOP</span>';
            } else if (signKey === 'no-entry') {
                visualEl.innerHTML = '<span class="preset-sign-graphic red-circle" style="width: 70px; height: 70px; font-size: 1.1rem; display: flex; align-items: center; justify-content: center; font-weight: bold;">NO</span>';
            } else {
                visualEl.innerHTML = '<span class="preset-sign-graphic no-parking-circle" style="width: 70px; height: 70px; background: #2563eb; color: white; border-radius: 50%; font-size: 1.6rem; border: 4px solid white; display: flex; align-items: center; justify-content: center; font-weight: bold;">P</span>';
            }
        }, 1800);
    };
    
    presetChips.forEach(chip => {
        chip.addEventListener('click', () => {
            const signKey = chip.getAttribute('data-sign');
            triggerScan(signKey);
        });
    });
    
    if (dropzone && fileInput) {
        dropzone.addEventListener('click', () => fileInput.click());
        
        fileInput.addEventListener('change', (e) => {
            if (e.target.files.length > 0) {
                triggerScan('stop');
            }
        });
        
        dropzone.addEventListener('dragover', (e) => {
            e.preventDefault();
            dropzone.style.borderColor = 'var(--accent)';
        });
        
        dropzone.addEventListener('dragleave', () => {
            dropzone.style.borderColor = 'var(--border-glass)';
        });
        
        dropzone.addEventListener('drop', (e) => {
            e.preventDefault();
            dropzone.style.borderColor = 'var(--border-glass)';
            if (e.dataTransfer.files.length > 0) {
                triggerScan('stop');
            }
        });
    }
}

// ── Citizen Rights & Challan Dispute helper ───────────────────────────────
function setupCitizenRights() {
    const tabs = document.querySelectorAll('.rights-tab');
    const tabContents = document.querySelectorAll('.rights-tab-content');
    
    tabs.forEach(tab => {
        tab.addEventListener('click', () => {
            const targetTab = tab.getAttribute('data-tab');
            tabs.forEach(t => t.classList.toggle('active', t === tab));
            tabContents.forEach(tc => tc.classList.toggle('hidden', tc.id !== 'tab-' + targetTab));
            
            // If rights AI chat tab is activated, auto-scroll chat to bottom
            if (targetTab === 'rights-ai-assistant') {
                scrollRightsToBottom();
            }
        });
    });
    
    const accordions = document.querySelectorAll('.accordion-trigger');
    accordions.forEach(trigger => {
        trigger.addEventListener('click', () => {
            const item = trigger.parentElement;
            const panel = trigger.nextElementSibling;
            
            item.classList.toggle('active');
            
            if (item.classList.contains('active')) {
                panel.style.maxHeight = panel.scrollHeight + "px";
            } else {
                panel.style.maxHeight = null;
            }
        });
    });
    
    const btnGenerate = document.getElementById('btn-generate-dispute');
    const btnPrint = document.getElementById('btn-print-dispute');
    const outputBox = document.getElementById('dispute-letter-box');
    
    if (btnGenerate) {
        btnGenerate.addEventListener('click', () => {
            const challanNo = document.getElementById('disp-challan-no').value.trim() || 'NOT_SPECIFIED';
            const vehicleNo = document.getElementById('disp-vehicle-no').value.trim() || 'NOT_SPECIFIED';
            const reasonSelect = document.getElementById('disp-reason');
            const reasonText = reasonSelect.options[reasonSelect.selectedIndex].text;
            const details = document.getElementById('disp-details').value.trim() || 'I was compliant with the road regulations at the specified timestamp and location.';
            
            const today = new Date().toLocaleDateString();
            
            const letterTemplate = `DISPUTE LETTER RE: TRAFFIC CHALLAN

Date: ${today}
Challan Number: ${challanNo}
Vehicle Number: ${vehicleNo}

To,
The Traffic Police Commissioner / Jurisdiction Authority

Sir/Madam,

I am writing to formally dispute the traffic challan number ${challanNo} issued against my vehicle ${vehicleNo}.

I am challenging this violation notice due to the following reason:
--> ${reasonText}

Additional Context & Summary:
${details}

I request a manual review of the camera coordinates and timestamp records. DigiLocker records and GPS location logs can support my request upon legal summons. Please cancel the outstanding compound liability.

Sincerely,
[Driver Signature]
DriveLegal Registered Citizen`;
            
            outputBox.textContent = letterTemplate;
            if (btnPrint) {
                btnPrint.classList.remove('hidden');
            }
        });
    }
    
    if (btnPrint) {
        btnPrint.addEventListener('click', () => {
            const printContent = outputBox.textContent;
            const windowUrl = 'About:Blank';
            const uniqueName = new Date().getTime();
            const printWindow = window.open(windowUrl, uniqueName, 'left=50000,top=50000,width=0,height=0');
            printWindow.document.write(`<pre style="font-family: monospace; font-size: 14px; padding: 40px;">${printContent}</pre>`);
            printWindow.document.close();
            printWindow.focus();
            printWindow.print();
            printWindow.close();
        });
    }

    // Bind simplify & translate buttons in citizen rights
    const btnExplainRights = document.querySelectorAll('.btn-explain-right');
    btnExplainRights.forEach(btn => {
        btn.addEventListener('click', (e) => {
            e.stopPropagation();
            const key = btn.getAttribute('data-right-key');
            triggerSimplifierModal('right', key);
        });
    });
}

// ── Start ──────────────────────────────────────────────────────────────────
window.addEventListener('DOMContentLoaded', init);

// ── AI Legal Simplifier & Translator Modal Controller ──────────────────────
let currentSimplifierSpeech = null;
let currentSimplifierText = '';
let currentSimplifierLang = 'english';
let currentSimplifierData = null;

function triggerSimplifierModal(type, key) {
    const modal = document.getElementById('simplifier-modal');
    const subtitle = document.getElementById('simplifier-subtitle');
    const title = document.getElementById('simplifier-title');
    const loading = document.getElementById('simplifier-loading');
    const textContainer = document.getElementById('simplifier-text');
    
    // Reset TTS and UI
    if (window.speechSynthesis) {
        window.speechSynthesis.cancel();
    }
    const ttsBtn = document.getElementById('btn-simplifier-tts');
    if (ttsBtn) {
        ttsBtn.classList.remove('speech-playing');
        ttsBtn.innerHTML = 'Listen (TTS)';
    }
    
    modal.classList.remove('hidden');
    loading.classList.remove('hidden');
    textContainer.innerHTML = '';
    
    currentSimplifierLang = 'english';
    
    // Highlight first tab
    document.querySelectorAll('.simplifier-tab').forEach(btn => {
        btn.classList.toggle('active', btn.getAttribute('data-lang') === 'english');
    });

    let code = '';
    let name = '';
    let description = '';
    
    if (type === 'violation') {
        const stateData = legalDatabase[appState.country].states[appState.state];
        const v = stateData.violations[key];
        code = v.code;
        name = v.name;
        description = v.explanation;
        title.textContent = 'AI Traffic Law Simplifier';
        subtitle.textContent = `${code} · ${name}`;
    } else {
        const index = key.split('-')[1];
        code = `Driver Right ${index}`;
        const accordionTriggers = document.querySelectorAll('.accordion-trigger');
        const triggerText = accordionTriggers[parseInt(index) - 1]?.querySelector('span')?.textContent || 'Driver Rights';
        name = triggerText;
        description = 'Driver Rights Protection Rules';
        title.textContent = 'AI Citizen Rights Simplifier';
        subtitle.textContent = name;
    }
    
    // Simulate/Load simplification
    setTimeout(async () => {
        loading.classList.add('hidden');
        
        let data = null;
        if (appState.apiKey && !appState.isOffline) {
            try {
                data = await fetchGroqSimplification(code, name, description);
            } catch (err) {
                console.error('Failed to fetch from Groq:', err);
            }
        }
        
        if (!data) {
            data = translationDatabase[type][key];
        }
        
        currentSimplifierData = data;
        textContainer.innerHTML = data.english;
        currentSimplifierText = data.english;
    }, 700);
}

async function fetchGroqSimplification(code, name, description) {
    const prompt = `Simplify the following legal section/right:
Section Code/Name: ${code}
Title: ${name}
Details: ${description}

Provide a response in strict JSON format with exactly 4 keys: "english", "tamil", "hindi", "telugu".
Each key must contain a simple, plain explanation suitable for common citizens in the respective language.
Do NOT output any markdown tags or backticks (e.g. \`\`\`json). Output raw JSON only.`;

    const response = await fetch('https://api.groq.com/openai/v1/chat/completions', {
        method: 'POST',
        headers: {
            'Content-Type': 'application/json',
            'Authorization': `Bearer ${appState.apiKey}`
        },
        body: JSON.stringify({
            model: appState.groqModel,
            max_tokens: 1200,
            messages: [
                { role: 'system', content: 'You are a legal simplification assistant. Always respond with raw JSON only, no markdown.' },
                { role: 'user', content: prompt }
            ]
        })
    });
    
    if (!response.ok) throw new Error('Groq API call failed');
    const resData = await response.json();
    const text = resData.choices?.[0]?.message?.content;
    const cleanText = text.replace(/```json/g, '').replace(/```/g, '').trim();
    return JSON.parse(cleanText);
}

// ── AI Rights Chat Helper Functions ─────────────────────────────────────────
function handleRightsUserSendMessage() {
    const rightsChatInput = document.getElementById('rights-chat-input');
    const text = rightsChatInput.value.trim();
    if (!text) return;
    sendRightsUserMessage(text);
    rightsChatInput.value = '';
    callRightsClaudeAPI(text);
}

function sendRightsUserMessage(text) {
    const rightsChatContainer = document.getElementById('rights-chat-messages-container');
    const time = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
    rightsChatContainer.insertAdjacentHTML('beforeend', `
        <div class="msg user-msg">
            <div class="msg-bubble">${escapeHtml(text)}</div>
            <span class="msg-time">${time}</span>
        </div>`);
    scrollRightsToBottom();
}

function addRightsBotMessage(html) {
    const rightsChatContainer = document.getElementById('rights-chat-messages-container');
    const time = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
    rightsChatContainer.insertAdjacentHTML('beforeend', `
        <div class="msg bot-msg">
            <div class="msg-bubble">${html}</div>
            <span class="msg-time">${time}</span>
        </div>`);
    scrollRightsToBottom();
}

function scrollRightsToBottom() {
    const rightsChatContainer = document.getElementById('rights-chat-messages-container');
    if (rightsChatContainer) {
        rightsChatContainer.scrollTop = rightsChatContainer.scrollHeight;
    }
}

async function callRightsClaudeAPI(userText) {
    if (!appState.rightsChatHistory) {
        appState.rightsChatHistory = [];
    }
    appState.rightsChatHistory.push({ role: 'user', content: userText });

    const rightsChatContainer = document.getElementById('rights-chat-messages-container');
    const indicatorId = 'rights-typing-' + Date.now();
    rightsChatContainer.insertAdjacentHTML('beforeend', `
        <div class="msg bot-msg" id="${indicatorId}">
            <div class="msg-bubble">
                <div class="typing-indicator">
                    <span class="typing-dot"></span><span class="typing-dot"></span><span class="typing-dot"></span>
                </div>
            </div>
        </div>`);
    scrollRightsToBottom();

    const removeTyping = () => {
        const el = document.getElementById(indicatorId);
        if (el) el.remove();
    };

    const simplResponse = checkForSimplificationQuery(userText);
    if (simplResponse) {
        setTimeout(() => {
            removeTyping();
            addRightsBotMessage(simplResponse);
            appState.rightsChatHistory.push({ role: 'assistant', content: simplResponse });
        }, 500);
        return;
    }

    if (!appState.apiKey || appState.isOffline) {
        setTimeout(() => {
            removeTyping();
            const response = localFallbackResponse(userText);
            addRightsBotMessage(response);
            appState.rightsChatHistory.push({ role: 'assistant', content: response });
        }, 600 + Math.random() * 500);
        return;
    }

    const stateData = legalDatabase[appState.country].states[appState.state];
    const country = legalDatabase[appState.country];
    const systemPrompt = `You are DriveLegal AI, specializing in Citizen Rights and traffic laws. You provide clear advice on driver rights during traffic stops, document validity, breathalyzer procedures, and vehicle impounding rules.
    
CURRENT LOCATION: ${appState.city}, ${stateData.name}, ${appState.country}
LEGAL FRAMEWORK: ${country.legalFramework}

Focus on helping citizens understand their rights clearly and in simple language. Format with HTML. Always remind the driver to stay polite and cooperate while asserting their legal rights.`;

    // Build messages array for Groq (OpenAI-compatible format)
    const rightsGroqMessages = [
        { role: 'system', content: systemPrompt },
        ...appState.rightsChatHistory.slice(-10)
    ];

    try {
        const response = await fetch('https://api.groq.com/openai/v1/chat/completions', {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                'Authorization': `Bearer ${appState.apiKey}`
            },
            body: JSON.stringify({
                model: appState.groqModel,
                max_tokens: 800,
                messages: rightsGroqMessages
            })
        });

        removeTyping();

        if (!response.ok) {
            const err = await response.json().catch(() => ({}));
            addRightsBotMessage(`API Error (${response.status}): ${err.error?.message || 'Unknown'}. Using local response helper.<br><br>${localFallbackResponse(userText)}`);
            return;
        }

        const data = await response.json();
        const aiText = data.choices?.[0]?.message?.content || 'No response received.';
        addRightsBotMessage(aiText);
        appState.rightsChatHistory.push({ role: 'assistant', content: aiText });
    } catch (err) {
        removeTyping();
        console.error('Groq rights chat API error:', err);
        addRightsBotMessage(`Connection error. Using local response helper.<br><br>${localFallbackResponse(userText)}`);
    }
}

// ── Simplification Query Detector ──────────────────────────────────────────
function checkForSimplificationQuery(userText) {
    const query = userText.toLowerCase().trim();
    
    let lang = 'english';
    if (query.match(/tamil|தமிழ்/)) lang = 'tamil';
    else if (query.match(/hindi|हिंदी/)) lang = 'hindi';
    else if (query.match(/telugu|తెలుగు/)) lang = 'telugu';
    
    let key = null;
    let type = null;
    
    if (query.match(/(section|sec|\b\xa7\b)\s*185/) || query.match(/drunk.*driving|alcohol|dui|dwi|drink.*drive/)) {
        key = 'substances';
        type = 'violations';
    } else if (query.match(/(section|sec|\b\xa7\b)\s*183/) || query.match(/speed|fast|mph|km/)) {
        key = 'speeding';
        type = 'violations';
    } else if (query.match(/(section|sec|\b\xa7\b)\s*194/) || query.match(/helmet|seatbelt|belt|safety/)) {
        key = 'safety';
        type = 'violations';
    } else if (query.match(/(section|sec|\b\xa7\b)\s*181/) || query.match(/licen|permit|dl\b/)) {
        key = 'license';
        type = 'violations';
    } else if (query.match(/(section|sec|\b\xa7\b)\s*190/) || query.match(/puc|pollution|smog|emission|smoke/)) {
        key = 'environmental';
        type = 'violations';
    } else if (query.match(/(section|sec|\b\xa7\b)\s*184/) || query.match(/mobile|phone|texting/)) {
        key = 'mobile';
        type = 'violations';
    } else if (query.match(/(section|sec|\b\xa7\b)\s*122/) || query.match(/park|towing|no park/)) {
        key = 'parking';
        type = 'violations';
    } else if (query.match(/digilocker|mparivahan|digital.*doc/)) {
        key = 'right-1';
        type = 'rights';
    } else if (query.match(/on-spot|constable|rank|si\b|authority/)) {
        key = 'right-2';
        type = 'rights';
    } else if (query.match(/seizure|seize|impound|take.*keys/)) {
        key = 'right-3';
        type = 'rights';
    } else if (query.match(/breathalyzer|straw|blood.*test/)) {
        key = 'right-4';
        type = 'rights';
    }
    
    if (query.match(/translate.*traffic.*law.*telugu/) || (query.match(/traffic.*law/) && lang === 'telugu' && !key)) {
        return `<strong>Telugu (తెలుగు) Traffic Laws Summary:</strong><br><br>
        • <strong>హెల్మెట్/సీట్ బెల్ట్:</strong> ద్విచక్ర వాహనాలపై హెల్మెట్ మరియు కార్లలో సీట్ బెల్ట్ తప్పనిసరి. ఉల్లంఘిస్తే లైసెన్స్ రద్దు కావచ్చు.<br>
        • <strong>స్పీడింగ్:</strong> రోడ్డు పరిమితి కంటే వేగంగా వెళ్తే జరిమానా పడుతుంది. రద్దీ ప్రాంతాల్లో నిఘా కెమెరాలు ఉంటాయి.<br>
        • <strong>డ్రంక్ డ్రైవింగ్:</strong> మద్యం సేవించి నడపడం నేరం. బ్రీత్ టెస్ట్ లో 30mg దాటితే కోర్టుకు వెళ్లాలి, జైలు శిక్ష కూడా పడవచ్చు.<br>
        • <strong>పత్రాలు:</strong> డ్రైవింగ్ లైసెన్స్, RC, ఇన్సూరెన్స్, PUC తప్పనిసరి. డిజిలాకర్ కాపీలు చట్టబద్ధంగా చెల్లుతాయి.`;
    }
    if (query.match(/translate.*traffic.*law.*tamil/) || (query.match(/traffic.*law/) && lang === 'tamil' && !key)) {
        return `<strong>Tamil (தமிழ்) போக்குவரத்து விதிகள் சுருக்கம்:</strong><br><br>
        • <strong>ஹெல்மெட்/சீட்பெல்ட்:</strong> இருசக்கர வாகனத்தில் ஹெல்மெட் மற்றும் காரில் சீட்பெல்ட் கட்டாயம். மீறினால் உரிமம் தற்காலிக ரத்து செய்யப்படலாம்.<br>
        • <strong>அதிவேகம்:</strong> வேக வரம்பை மீறினால் அபராதம் விதிக்கப்படும். நெடுஞ்சாலைகளில் AI கேமராக்கள் கண்காணிக்கின்றன.<br>
        • <strong>மது அருந்தி ஓட்டுதல்:</strong> இது குற்றமாகும். சோதனையில் 30mg தாம்பத்தியம் இருந்தால் ₹10,000 அபராதம் மற்றும் சிறை தண்டனை விதிக்கப்படலாம்.<br>
        • <strong>ஆவணங்கள்:</strong> உரிமம், RC, இன்சூரன்ஸ், PUC அவசியம். டிஜிலாக்கர் டிஜிட்டல் ஆவணங்கள் செல்லுபடியாகும்.`;
    }
    if (query.match(/translate.*traffic.*law.*hindi/) || (query.match(/traffic.*law/) && lang === 'hindi' && !key)) {
        return `<strong>Hindi (हिंदी) यातायात नियम सारांश:</strong><br><br>
        • <strong>हेलमेट/सीटबेल्ट:</strong> दुपहिया पर हेलमेट और कार में सीटबेल्ट अनिवार्य है। उल्लंघन करने पर लाइसेंस निलंबित हो सकता है।<br>
        • <strong>ओवर स्पीडिंग:</strong> गति सीमा से तेज चलने पर जुर्माना। कैमरे हर जगह सक्रिय हैं।<br>
        • <strong>शराब पीकर गाड़ी चलाना:</strong> यह गंभीर अपराध है। खून में 30mg से अधिक अल्कोहल होने पर कोर्ट का चक्कर और जेल हो सकती है।<br>
        • <strong>दस्तावेज:</strong> ड्राइविंग लाइसेंस, आरसी, बीमा, पीयूसी अनिवार्य हैं। डिजीलॉकर मान्य है।`;
    }

    if (key && type) {
        const item = translationDatabase[type][key];
        const text = item[lang];
        
        let header = '';
        if (type === 'violations') {
            const stateData = legalDatabase[appState.country].states[appState.state];
            const vData = stateData.violations[key];
            header = `<strong>${vData.code} (${vData.name}) Simplified:</strong><br><br>`;
        } else {
            header = `<strong>Driver Right ${key.split('-')[1]} Simplified:</strong><br><br>`;
        }
        
        return header + text;
    }
    
    if (query.match(/what.*traffic.*section.*mean/) || query.match(/explain.*legal.*clause/) || query.match(/explain.*traffic.*law/)) {
        return `I can simplify traffic laws, MVA sections, and driver rights for you in multiple languages!<br><br>
        Try asking me:<br>
        • <em>"Explain Section 185 MVA in Tamil"</em><br>
        • <em>"Explain Section 183 in simple language"</em><br>
        • <em>"Explain helmet law in Hindi"</em><br><br>
        Or click the <strong>Simplify</strong> button beside any law in the <strong>Traffic Law Explorer</strong>.`;
    }
    
    return null;
}

// ── Geo-Fenced Lookup Implementation ───────────────────────────────────────
function initGeoLookup() {
    const geoSelectCountry = document.getElementById('geo-select-country');
    const geoSelectState = document.getElementById('geo-select-state');
    const geoSelectCity = document.getElementById('geo-select-city');
    const btnGeoDetect = document.getElementById('btn-geo-detect');
    
    if (geoSelectCountry) {
        geoSelectCountry.value = appState.country;
        populateGeoStates();
        if (geoSelectState) {
            geoSelectState.value = appState.state;
            populateGeoCities();
            if (geoSelectCity) {
                geoSelectCity.value = appState.city;
            }
        }
        
        geoSelectCountry.addEventListener('change', () => {
            if (isSyncingLocation) return;
            populateGeoStates();
            const newState = geoSelectState ? geoSelectState.value : '';
            populateGeoCities();
            const newCity = geoSelectCity ? geoSelectCity.value : '';
            syncGeoLocationToGlobal(geoSelectCountry.value, newState, newCity, 'manual');
        });
    }
    
    if (geoSelectState) {
        geoSelectState.addEventListener('change', () => {
            if (isSyncingLocation) return;
            populateGeoCities();
            const newCity = geoSelectCity ? geoSelectCity.value : '';
            syncGeoLocationToGlobal(geoSelectCountry.value, geoSelectState.value, newCity, 'manual');
        });
    }
    
    if (geoSelectCity) {
        geoSelectCity.addEventListener('change', () => {
            if (isSyncingLocation) return;
            syncGeoLocationToGlobal(geoSelectCountry.value, geoSelectState.value, geoSelectCity.value, 'manual');
        });
    }
    
    if (btnGeoDetect) {
        btnGeoDetect.addEventListener('click', triggerGeoPageGPS);
    }
    
    const geoFilterCategory = document.getElementById('geo-filter-category');
    if (geoFilterCategory) {
        geoFilterCategory.addEventListener('change', () => {
            renderGeoLocalFees();
        });
    }
    
    const isCached = localStorage.getItem('drivelegal_last_country') !== null;
    const source = isCached ? 'cached' : 'manual';
    syncGeoLocationToGlobal(appState.country, appState.state, appState.city, source);
}

function populateGeoStates() {
    const geoSelectCountry = document.getElementById('geo-select-country');
    const geoSelectState = document.getElementById('geo-select-state');
    if (!geoSelectCountry || !geoSelectState) return;
    
    const countryCode = geoSelectCountry.value;
    const country = legalDatabase[countryCode];
    if (!country) return;
    
    geoSelectState.innerHTML = '';
    Object.keys(country.states).forEach(code => {
        const o = document.createElement('option');
        o.value = code;
        o.textContent = country.states[code].name;
        geoSelectState.appendChild(o);
    });
}

function populateGeoCities() {
    const geoSelectCountry = document.getElementById('geo-select-country');
    const geoSelectState = document.getElementById('geo-select-state');
    const geoSelectCity = document.getElementById('geo-select-city');
    if (!geoSelectCountry || !geoSelectState || !geoSelectCity) return;
    
    const countryCode = geoSelectCountry.value;
    const stateCode = geoSelectState.value;
    const country = legalDatabase[countryCode];
    if (!country) return;
    const state = country.states[stateCode];
    if (!state) return;
    
    geoSelectCity.innerHTML = '';
    state.cities.forEach(city => {
        const o = document.createElement('option');
        o.value = city;
        o.textContent = city;
        geoSelectCity.appendChild(o);
    });
}

function syncGeoLocationToGlobal(country, state, city, source = 'manual') {
    if (isSyncingLocation) return;
    isSyncingLocation = true;
    try {
        appState.country = country;
        
        if (selectCountry) selectCountry.value = country;
        
        populateStates(state, city);
        
        appState.state = state;
        appState.city = city;
        
        localStorage.setItem('drivelegal_last_country', country);
        localStorage.setItem('drivelegal_last_state', state);
        localStorage.setItem('drivelegal_last_city', city);
        
        const geoSelectCountry = document.getElementById('geo-select-country');
        const geoSelectState = document.getElementById('geo-select-state');
        const geoSelectCity = document.getElementById('geo-select-city');
        
        if (geoSelectCountry) {
            if (geoSelectCountry.value !== country) {
                geoSelectCountry.value = country;
            }
            populateGeoStates();
        }
        if (geoSelectState) {
            geoSelectState.value = state;
            populateGeoCities();
        }
        if (geoSelectCity) {
            geoSelectCity.value = city;
        }
        
        const geoFilterCategory = document.getElementById('geo-filter-category');
        if (geoFilterCategory) {
            geoFilterCategory.value = 'all';
        }
        
        updateLocationDisplay();
        populateViolationsDropdown();
        recalculateChallan();
        renderLawExplorer();
        
        updateDashboardGpsWidget(source);
        renderGeoLocalFees();
        
        const offlineBanner = document.getElementById('geo-offline-banner');
        if (offlineBanner) {
            if (appState.isOffline) {
                offlineBanner.classList.remove('hidden');
            } else {
                offlineBanner.classList.add('hidden');
            }
        }
    } finally {
        isSyncingLocation = false;
    }
}

function updateDashboardGpsWidget(source) {
    const dashLocation = document.getElementById('dash-gps-location');
    const dashStatus = document.getElementById('dash-gps-status');
    const dashFees = document.getElementById('dash-gps-fees');
    const dashSync = document.getElementById('dash-gps-sync');
    
    const countryData = legalDatabase[appState.country];
    if (!countryData) return;
    const stateData = countryData.states[appState.state];
    if (!stateData) return;
    
    if (dashLocation) {
        dashLocation.textContent = `${appState.city}, ${stateData.name}`;
    }
    
    if (dashStatus) {
        if (source === 'gps') {
            dashStatus.innerHTML = `<span class="status-dot green"></span> Active (GPS)`;
        } else if (source === 'cached') {
            dashStatus.innerHTML = `<span class="status-dot green"></span> Offline (Cached)`;
        } else {
            dashStatus.innerHTML = `<span class="status-dot orange"></span> Active (Manual)`;
        }
    }
    
    if (dashFees) {
        let hasCustomFees = false;
        if (stateData.violations) {
            for (const key of Object.keys(stateData.violations)) {
                const v = stateData.violations[key];
                if (v.localCompounding && v.localCompounding[appState.city] !== undefined) {
                    hasCustomFees = true;
                    break;
                }
            }
        }
        dashFees.textContent = hasCustomFees ? 'Yes' : 'Base Only';
    }
    
    if (dashSync) {
        dashSync.textContent = 'Yes';
    }
}

function updateGeoGpsDisplay(lat, lng, status, errorMsg = '') {
    const coordsDisplay = document.getElementById('geo-coords-display');
    const statusVal = document.getElementById('geo-gps-status-val');
    const lastUpdated = document.getElementById('geo-last-updated');
    const warningBanner = document.getElementById('geo-gps-warning');
    
    if (coordsDisplay) {
        if (lat !== null && lng !== null) {
            coordsDisplay.textContent = `Lat: ${lat.toFixed(4)}, Lng: ${lng.toFixed(4)}`;
        } else {
            coordsDisplay.textContent = 'Lat: --, Lng: --';
        }
    }
    
    if (statusVal) {
        if (status === 'active') {
            statusVal.innerHTML = `<span class="status-dot green"></span> Active`;
        } else if (status === 'acquiring') {
            statusVal.innerHTML = `<span class="status-dot pulsing"></span> Acquiring...`;
        } else if (status === 'failed') {
            statusVal.innerHTML = `<span class="status-dot red"></span> Failed`;
        } else {
            statusVal.innerHTML = `<span class="status-dot"></span> Inactive`;
        }
    }
    
    if (lastUpdated) {
        if (status === 'active') {
            lastUpdated.textContent = `Last Updated: ${new Date().toLocaleTimeString()}`;
        } else {
            lastUpdated.textContent = 'Last Updated: Never';
        }
    }
    
    if (warningBanner) {
        if (status === 'failed' && errorMsg) {
            warningBanner.textContent = `GPS Access Denied / Failed: ${errorMsg}. Manually select location.`;
            warningBanner.classList.remove('hidden');
        } else {
            warningBanner.classList.add('hidden');
        }
    }
}

function findNearestGeofence(lat, lng) {
    let nearest = null;
    let minDistance = Infinity;
    
    for (const zone of geofenceBounds) {
        const midLat = (zone.minLat + zone.maxLat) / 2;
        const midLng = (zone.minLng + zone.maxLng) / 2;
        
        // Euclidean distance approximation
        const dLat = lat - midLat;
        const dLng = lng - midLng;
        const dist = Math.sqrt(dLat * dLat + dLng * dLng);
        
        if (dist < minDistance) {
            minDistance = dist;
            nearest = zone;
        }
    }
    return nearest;
}

function triggerGeoPageGPS() {
    const dot = document.getElementById('location-dot');
    
    if (!navigator.geolocation) {
        updateGeoGpsDisplay(null, null, 'failed', 'GPS not supported by your browser');
        showGpsMsg('GPS not supported by your browser.', 'error');
        if (dot) dot.className = 'status-dot';
        return;
    }
    
    updateGeoGpsDisplay(null, null, 'acquiring');
    showGpsMsg('Acquiring GPS signal...', 'info');
    if (dot) dot.className = 'status-dot pulsing';
    
    navigator.geolocation.getCurrentPosition(
        async (position) => {
            const { latitude, longitude } = position.coords;
            showGpsMsg(`GPS: ${latitude.toFixed(4)}, ${longitude.toFixed(4)} — Matching jurisdiction...`, 'info');
            
            let match = geoFenceMatch(latitude, longitude);
            let isNearestFallback = false;
            
            if (!match) {
                match = findNearestGeofence(latitude, longitude);
                isNearestFallback = true;
            }
            
            if (match) {
                updateGeoGpsDisplay(latitude, longitude, 'active');
                if (dot) dot.className = 'status-dot green';
                
                if (isNearestFallback) {
                    showGpsMsg(`Locked to nearest match: ${match.city}, ${match.stateName}`, 'success');
                    syncGeoLocationToGlobal(match.country, match.state, match.city, 'gps');
                    addBotMessage(`<strong>GPS Coordinate Match:</strong> Coordinates matched nearest active jurisdiction <strong>${match.city}, ${match.stateName}</strong>. Traffic laws, compounding fees, and the calculator have been updated.`);
                } else {
                    showGpsMsg(`Geo-fenced to: ${match.city}, ${match.stateName}`, 'success');
                    syncGeoLocationToGlobal(match.country, match.state, match.city, 'gps');
                    addBotMessage(`<strong>GPS Geo-fence Match:</strong> Location locked to <strong>${match.city}, ${match.stateName}</strong>. Traffic laws, compounding fees, and the calculator have been updated for your jurisdiction.`);
                }
            } else {
                updateGeoGpsDisplay(latitude, longitude, 'failed', 'No matching jurisdiction found for these coordinates');
                showGpsMsg(`Coords: ${latitude.toFixed(3)}°N, ${longitude.toFixed(3)}°E — No exact match.`, 'warning');
                if (dot) dot.className = 'status-dot';
            }
        },
        (error) => {
            const msgs = {1:'Permission denied', 2:'Position unavailable', 3:'Request timed out'};
            const errorStr = msgs[error.code] || error.message;
            updateGeoGpsDisplay(null, null, 'failed', errorStr);
            showGpsMsg(`GPS Error: ${errorStr}. Manually select your location.`, 'error');
            if (dot) dot.className = 'status-dot';
        },
        { timeout: 8000, maximumAge: 60000, enableHighAccuracy: true }
    );
}

function renderGeoLocalFees() {
    const feesHeaderTitle = document.getElementById('geo-fees-header-title');
    const lblFramework = document.getElementById('geo-lbl-framework');
    const lblStateAdd = document.getElementById('geo-lbl-state-add');
    const feesList = document.getElementById('geo-fees-list');
    
    if (!feesList) return;
    
    const countryData = legalDatabase[appState.country];
    if (!countryData) return;
    const stateData = countryData.states[appState.state];
    if (!stateData) return;
    
    const symbol = countryData.currency;
    
    if (feesHeaderTitle) {
        feesHeaderTitle.textContent = `Compounding Fees: ${appState.city} (${stateData.name})`;
    }
    
    if (lblFramework) {
        lblFramework.textContent = countryData.legalFramework;
    }
    
    if (lblStateAdd) {
        lblStateAdd.textContent = stateData.stateAddition;
    }
    
    feesList.innerHTML = '';
    
    const geoFilterCategory = document.getElementById('geo-filter-category');
    const selectedCategory = geoFilterCategory ? geoFilterCategory.value : 'all';
    
    Object.keys(stateData.violations).forEach(key => {
        if (selectedCategory !== 'all' && key !== selectedCategory) return;
        
        const v = stateData.violations[key];
        
        const modifier = v.vehicleModifiers[appState.vehicleType] || 1.0;
        const baseCalculated = Math.round(v.baseFine * modifier);
        const stateCalculated = v.stateAdd;
        const cityCompounding = (v.localCompounding && v.localCompounding[appState.city] !== undefined) ? v.localCompounding[appState.city] : 0;
        const total = baseCalculated + stateCalculated + cityCompounding;
        
        const card = document.createElement('div');
        card.className = 'fee-card';
        
        card.innerHTML = `
            <div class="fee-card-header">
                <span class="fee-card-title">${v.name}</span>
                <span class="fee-card-code">${v.code}</span>
            </div>
            <div class="fee-breakdown-grid">
                <div class="breakdown-item">
                    <span class="breakdown-label">Base Fine</span>
                    <span class="breakdown-value">${symbol}${baseCalculated.toLocaleString()} <span style="font-size:0.65rem; color:var(--text-muted);">(x${modifier})</span></span>
                </div>
                <div class="breakdown-item">
                    <span class="breakdown-label">State Add</span>
                    <span class="breakdown-value">+${symbol}${stateCalculated.toLocaleString()}</span>
                </div>
                <div class="breakdown-item">
                    <span class="breakdown-label">Local Fee</span>
                    <span class="breakdown-value">+${symbol}${cityCompounding.toLocaleString()}</span>
                </div>
            </div>
            <div style="font-size: 0.78rem; color: var(--text-secondary); line-height: 1.4; margin-bottom: 8px; font-style: italic;">
                ${v.explanation}
            </div>
            <div class="fee-card-footer">
                <span class="total-fee-label">Total Fee</span>
                <span class="total-fee-value">${symbol}${total.toLocaleString()}</span>
            </div>
        `;
        
        feesList.appendChild(card);
    });
    
    if (!feesList.children.length) {
        feesList.innerHTML = `<div style="text-align:center;color:var(--text-muted);padding:30px;grid-column: 1 / -1;width: 100%;">No compounding violations match this category.</div>`;
    }
}
