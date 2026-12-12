export const TAXONOMY = [
  {
    id: 'flexible_packaging_pouches',
    label: 'Flexible Packaging & Pouches',
    industry: 'Packaging',
    related: ['labels_printing'],
    terms: [
      'pouch', 'pouches', 'stand-up pouch', 'standup pouch', 'laminate', 'flexible laminate',
      'food-grade pouch', 'food-safe pouch', 'printed pouch', 'sachet', 'sachets',
      'rotogravure', 'zipper pouch', 'retort pouch', 'snack packaging', 'namkeen pouch',
      'barrier pouch', 'pillow pouch', 'gusset pouch', 'multi-layer pouch'
    ]
  },
  {
    id: 'plastic_films_raw',
    label: 'Plastic Films & Polymer Rolls',
    industry: 'Plastics and films',
    related: [],
    terms: [
      'bopp', 'pet film', 'bopet', 'cpp film', 'ldpe film', 'lldpe', 'film roll',
      'packaging film', 'polymer film', 'polyfilm', 'lamination film', 'metallised film',
      'shrink film', 'stretch wrap', 'polypropylene film', 'polyester film'
    ]
  },
  {
    id: 'corrugated_cartons',
    label: 'Corrugated Boxes & Cartons',
    industry: 'Packaging',
    related: [],
    terms: [
      'corrugated box', 'corrugated carton', 'master carton', '3-ply box', '5-ply box',
      '7-ply box', 'shipping box', 'mono carton', 'folding carton', 'cardboard box',
      'kraft box', 'die-cut box', 'duplex box'
    ]
  },
  {
    id: 'labels_printing',
    label: 'Labels, Stickers & Commercial Printing',
    industry: 'Printing',
    related: ['flexible_packaging_pouches', 'corrugated_cartons'],
    terms: [
      'label', 'labels', 'sticker', 'stickers', 'barcode label', 'bopp label',
      'offset printing', 'flexo printing', 'product label', 'shrink sleeve',
      'thermal label', 'packaging print', 'brochure printing'
    ]
  },
  {
    id: 'contract_manufacturing_food',
    label: 'Food Contract Manufacturing & Co-Packing',
    industry: 'Food processing',
    related: ['packaged_snacks_fmcg', 'spices_ingredients'],
    terms: [
      'contract manufacturing', 'contract manufacturer', 'job work', 'co-packing',
      'copacking', 'white label', 'private label', 'third party manufacturing',
      'spare capacity', 'production capacity', 'fried snack', 'namkeen', 'extruded snacks',
      'biscuits manufacturing', 'bakery line', 'ready to eat', 'snack line', 'tolling'
    ]
  },
  {
    id: 'packaged_snacks_fmcg',
    label: 'Packaged Foods & D2C Snack Brands',
    industry: 'Food and beverage (D2C brand)',
    related: ['fmcg_distribution', 'contract_manufacturing_food'],
    terms: [
      'snack brand', 'packaged food', 'namkeen brand', 'd2c food', 'co-branded',
      'bundle partnership', 'sku', 'skus', 'ready-to-eat', 'healthy snacks',
      'roasted snacks', 'beverage brand', 'confectionery'
    ]
  },
  {
    id: 'spices_ingredients',
    label: 'Spices, Flours & Food Ingredients',
    industry: 'Food processing',
    related: ['contract_manufacturing_food', 'agri_commodities'],
    terms: [
      'spice', 'spices', 'masala', 'besan', 'gram flour', 'edible oil', 'palmolein',
      'seasoning', 'flavouring', 'food ingredient', 'dehydrated onion', 'starch',
      'pulse flour', 'maltodextrin'
    ]
  },
  {
    id: 'fmcg_distribution',
    label: 'FMCG Distribution & Retail Channels',
    industry: 'FMCG distribution',
    related: ['packaged_snacks_fmcg', 'ptl_freight'],
    terms: [
      'fmcg distribution', 'distributor', 'general trade', 'retail outlets',
      'super stockist', 'cfa', 'carrying and forwarding', 'modern trade',
      'kirana network', 'channel partner', 'regional distributor', 'horeca supply'
    ]
  },
  {
    id: 'ptl_freight',
    label: 'Part-Truckload & Road Freight',
    industry: 'Logistics',
    related: ['ftl_logistics', 'warehousing_fulfilment', 'fleet_tracking_saas'],
    terms: [
      'part-truckload', 'ptl', 'ftl', 'freight', 'road transport', 'goods carrier',
      'cargo', 'parcel logistics', 'ambient freight', 'line haul', 'dispatch',
      'trucking', 'transporter', 'intercity transport'
    ]
  },
  {
    id: 'ftl_logistics',
    label: 'Full-Truckload & Container Transport',
    industry: 'Logistics',
    related: ['ptl_freight', 'cold_chain'],
    terms: [
      'full truckload', 'ftl', 'container truck', '32ft', 'trailer', 'bulk haulage',
      'dedicated fleet', 'plant to depot', 'heavy transport'
    ]
  },
  {
    id: 'cold_chain',
    label: 'Cold Chain & Refrigerated Logistics',
    industry: 'Cold chain',
    related: ['ptl_freight', 'warehousing_fulfilment'],
    terms: [
      'cold chain', 'reefer', 'refrigerated', 'temperature controlled', 'cold storage',
      'chiller', 'frozen transport', 'pharma cold', 'dairy logistics'
    ]
  },
  {
    id: 'warehousing_fulfilment',
    label: 'Warehousing & 3PL Fulfilment',
    industry: 'Logistics',
    related: ['ptl_freight', 'fmcg_distribution'],
    terms: [
      'warehouse', 'warehousing', '3pl', 'fulfilment', 'fulfillment', 'godown',
      'dark store', 'inventory storage', 'pallet storage', 'pick and pack'
    ]
  },
  {
    id: 'fleet_tracking_saas',
    label: 'Fleet Tracking & Telematics Software',
    industry: 'Software (SaaS)',
    related: ['erp_inventory_saas', 'iot_hardware'],
    terms: [
      'fleet tracking', 'gps tracking', 'telematics', 'route planning',
      'route optimisation', 'route optimization', 'vehicle tracking', 'driver app',
      'fuel monitoring', 'eld', 'dispatch software', 'transport management', 'tms'
    ]
  },
  {
    id: 'erp_inventory_saas',
    label: 'ERP, Billing & Inventory SaaS',
    industry: 'Software (SaaS)',
    related: ['fleet_tracking_saas', 'it_reseller_channel'],
    terms: [
      'erp', 'inventory software', 'gst billing', 'wms', 'warehouse management',
      'crm', 'b2b portal', 'order management', 'tally integration', 'factory software',
      'mes', 'production planning software'
    ]
  },
  {
    id: 'it_reseller_channel',
    label: 'B2B Software Resellers & System Integrators',
    industry: 'Software (SaaS)',
    related: ['fleet_tracking_saas', 'erp_inventory_saas'],
    terms: [
      'reseller', 'resellers', 'channel sales', 'system integrator', 'it partner',
      'saas distributor', 'implementation partner', 'var', 'tier-2 reseller'
    ]
  },
  {
    id: 'solar_epc',
    label: 'Commercial & Industrial Solar EPC',
    industry: 'Solar and energy',
    related: ['electrical_panels', 'energy_audit'],
    terms: [
      'solar', 'rooftop solar', 'solar installation', 'solar epc', 'kw solar',
      'mw solar', 'photovoltaic', 'solar plant', 'opex solar', 'capex solar',
      'net metering', 'inverter', 'solar panel'
    ]
  },
  {
    id: 'electrical_panels',
    label: 'Electrical Panels, Switchgear & Transformers',
    industry: 'Machinery',
    related: ['solar_epc', 'industrial_automation'],
    terms: [
      'switchgear', 'mcc panel', 'pcc panel', 'control panel', 'apfc panel',
      'transformer', 'ups industrial', 'dg set', 'busbar', 'electrical wiring'
    ]
  },
  {
    id: 'energy_audit',
    label: 'Energy Audits & Boiler Efficiency',
    industry: 'Solar and energy',
    related: ['solar_epc', 'industrial_machinery'],
    terms: [
      'energy audit', 'boiler', 'steam', 'biomass briquette', 'heat recovery',
      'power quality', 'open access power'
    ]
  },
  {
    id: 'textile_fabric',
    label: 'Woven, Knitted & Technical Fabrics',
    industry: 'Textiles',
    related: ['garment_jobwork', 'yarn_spinning'],
    terms: [
      'cotton fabric', 'greige fabric', 'knitted fabric', 'denim', 'polyester fabric',
      'canvas', 'non-woven fabric', 'pp spunbond', 'dyeing', 'fabric finishing'
    ]
  },
  {
    id: 'garment_jobwork',
    label: 'Apparel & Uniform Contract Stitching',
    industry: 'Textiles',
    related: ['textile_fabric'],
    terms: [
      'garment manufacturing', 'cmt', 'stitching', 'apparel job work', 'uniforms',
      't-shirt manufacturing', 'workwear', 'cotton bags', 'jute bags', 'embroidery'
    ]
  },
  {
    id: 'yarn_spinning',
    label: 'Yarn, Thread & Fibre Supply',
    industry: 'Textiles',
    related: ['textile_fabric'],
    terms: [
      'cotton yarn', 'polyester yarn', 'sewing thread', 'viscose yarn', 'cone yarn',
      'texturised yarn', 'knitting yarn'
    ]
  },
  {
    id: 'agri_commodities',
    label: 'Agri Produce, Pulses & Oilseeds',
    industry: 'Agri-inputs',
    related: ['spices_ingredients', 'agri_inputs_crop'],
    terms: [
      'soybean', 'wheat', 'chana', 'gram', 'groundnut', 'maize', 'pulses',
      'grain', 'potato', 'onion', 'turmeric', 'chilli', 'cumin', 'agri commodity'
    ]
  },
  {
    id: 'agri_inputs_crop',
    label: 'Seeds, Bio-Fertilisers & Crop Protection',
    industry: 'Agri-inputs',
    related: ['agri_commodities', 'drip_irrigation'],
    terms: [
      'bio-fertiliser', 'organic fertiliser', 'vermicompost', 'hybrid seeds',
      'micronutrients', 'pesticide', 'crop protection', 'neem oil', 'agri input'
    ]
  },
  {
    id: 'drip_irrigation',
    label: 'Drip Irrigation & HDPE Pipes',
    industry: 'Agri-inputs',
    related: ['agri_inputs_crop', 'injection_moulding'],
    terms: [
      'drip irrigation', 'hdpe pipe', 'pvc pipe', 'sprinkler', 'water pump',
      'micro irrigation', 'agricultural pipe'
    ]
  },
  {
    id: 'cnc_machining',
    label: 'CNC Machining & Precision Turned Parts',
    industry: 'Auto components',
    related: ['sheet_metal', 'casting_forging'],
    terms: [
      'cnc', 'cnc machining', 'vmc', 'turned parts', 'precision components',
      'auto components', 'shafts', 'bushes', 'flanges', 'fasteners', 'nuts bolts'
    ]
  },
  {
    id: 'sheet_metal',
    label: 'Sheet Metal Fabrication & Stamping',
    industry: 'Auto components',
    related: ['cnc_machining', 'industrial_machinery'],
    terms: [
      'sheet metal', 'laser cutting', 'bending', 'press shop', 'stamping',
      'powder coating', 'metal enclosure', 'welded frame', 'fabrication'
    ]
  },
  {
    id: 'casting_forging',
    label: 'Foundry Castings & Forgings',
    industry: 'Auto components',
    related: ['cnc_machining', 'industrial_machinery'],
    terms: [
      'grey iron casting', 'sg iron', 'die casting', 'aluminium casting',
      'forging', 'foundry', 'investment casting', 'sand casting'
    ]
  },
  {
    id: 'pcb_assembly',
    label: 'PCB Assembly & Electronics Manufacturing',
    industry: 'Electronics assembly',
    related: ['iot_hardware', 'wire_harness'],
    terms: [
      'pcb', 'pcba', 'smt', 'electronics assembly', 'ems', 'circuit board',
      'box build', 'led driver', 'power supply board', 'soldering'
    ]
  },
  {
    id: 'iot_hardware',
    label: 'IoT Sensors, GPS Devices & Controllers',
    industry: 'Electronics assembly',
    related: ['pcb_assembly', 'fleet_tracking_saas'],
    terms: [
      'gps device', 'iot gateway', 'rfid', 'sensor module', 'plc', 'controller',
      'smart meter', 'telemetry hardware', 'embedded device'
    ]
  },
  {
    id: 'wire_harness',
    label: 'Wiring Harnesses & Industrial Cables',
    industry: 'Electronics assembly',
    related: ['pcb_assembly', 'electrical_panels'],
    terms: [
      'wire harness', 'cable assembly', 'control cable', 'armoured cable',
      'connector harness', 'copper cable'
    ]
  },
  {
    id: 'chemicals_resins',
    label: 'Industrial Chemicals, Adhesives & Solvents',
    industry: 'Chemicals',
    related: ['water_treatment'],
    terms: [
      'adhesive', 'lamination adhesive', 'printing ink', 'solvent', 'resin',
      'masterbatch', 'calcium carbonate', 'caustic soda', 'surfactant', 'lubricant'
    ]
  },
  {
    id: 'water_treatment',
    label: 'ETP, RO Plants & Water Treatment',
    industry: 'Chemicals',
    related: ['chemicals_resins', 'industrial_machinery'],
    terms: [
      'etp', 'stp', 'ro plant', 'water treatment', 'effluent treatment',
      'water testing', 'dosing chemical', 'boiler chemical'
    ]
  },
  {
    id: 'industrial_machinery',
    label: 'Packaging & Food Processing Machinery',
    industry: 'Machinery',
    related: ['contract_manufacturing_food', 'industrial_automation'],
    terms: [
      'ffs machine', 'form fill seal', 'pouch packing machine', 'namkeen fryer',
      'extruder', 'conveyor', 'mixer', 'pulveriser', 'sealing machine', 'shrink tunnel'
    ]
  },
  {
    id: 'industrial_automation',
    label: 'Factory Automation & Material Handling',
    industry: 'Machinery',
    related: ['industrial_machinery', 'electrical_panels'],
    terms: [
      'plc automation', 'scada', 'forklift', 'pallet truck', 'air compressor',
      'chiller plant', 'pneumatic', 'belt conveyor', 'weighbridge'
    ]
  },
  {
    id: 'injection_moulding',
    label: 'Injection Moulding & Rigid Containers',
    industry: 'Plastics and films',
    related: ['plastic_films_raw', 'flexible_packaging_pouches'],
    terms: [
      'injection moulding', 'blow moulding', 'hdpe jar', 'pet bottle', 'jerrycan',
      'plastic crate', 'caps and closures', 'rigid packaging', 'food tub'
    ]
  },
  {
    id: 'qa_lab_testing',
    label: 'Food, Material & NABL Lab Testing',
    industry: 'Chemicals',
    related: ['contract_manufacturing_food', 'water_treatment'],
    terms: [
      'nabl', 'lab testing', 'shelf life testing', 'nutritional analysis',
      'microbiology', 'fssai testing', 'migration testing', 'calibration'
    ]
  },
  {
    id: 'd2c_fulfilment_growth',
    label: 'D2C Packaging, Marketplace & Brand Ops',
    industry: 'Food and beverage (D2C brand)',
    related: ['packaged_snacks_fmcg', 'warehousing_fulfilment'],
    terms: [
      'd2c', 'ecommerce fulfilment', 'quick commerce', 'marketplace onboarding',
      'amazon seller', 'subscription box', 'brand distribution'
    ]
  },
  {
    id: 'export_compliance',
    label: 'Export Documentation & Customs Brokerage',
    industry: 'Logistics',
    related: ['ftl_logistics', 'fmcg_distribution'],
    terms: [
      'cha', 'customs clearance', 'export freight', 'sea freight', 'icd',
      'apeda', 'phytosanitary', 'container booking'
    ]
  }
];

export const INDIAN_STATES = [
  'Andhra Pradesh', 'Arunachal Pradesh', 'Assam', 'Bihar', 'Chhattisgarh',
  'Goa', 'Gujarat', 'Haryana', 'Himachal Pradesh', 'Jharkhand', 'Karnataka',
  'Kerala', 'Madhya Pradesh', 'Maharashtra', 'Manipur', 'Meghalaya', 'Mizoram',
  'Nagaland', 'Odisha', 'Punjab', 'Rajasthan', 'Sikkim', 'Tamil Nadu',
  'Telangana', 'Tripura', 'Uttar Pradesh', 'Uttarakhand', 'West Bengal',
  'Delhi', 'Chandigarh', 'Puducherry', 'Jammu and Kashmir', 'Ladakh',
  'Dadra and Nagar Haveli and Daman and Diu', 'Andaman and Nicobar Islands', 'Lakshadweep'
];

export const STATE_ALIASES = {
  'mp': 'Madhya Pradesh',
  'm.p.': 'Madhya Pradesh',
  'madhya pradesh': 'Madhya Pradesh',
  'mh': 'Maharashtra',
  'maharashtra': 'Maharashtra',
  'gj': 'Gujarat',
  'gujarat': 'Gujarat',
  'rj': 'Rajasthan',
  'rajasthan': 'Rajasthan',
  'cg': 'Chhattisgarh',
  'chhattisgarh': 'Chhattisgarh',
  'up': 'Uttar Pradesh',
  'u.p.': 'Uttar Pradesh',
  'uttar pradesh': 'Uttar Pradesh',
  'dl': 'Delhi',
  'delhi': 'Delhi',
  'delhi ncr': 'Delhi',
  'ncr': 'Delhi',
  'new delhi': 'Delhi',
  'tn': 'Tamil Nadu',
  'tamil nadu': 'Tamil Nadu',
  'ka': 'Karnataka',
  'karnataka': 'Karnataka',
  'kl': 'Kerala',
  'kerala': 'Kerala',
  'ts': 'Telangana',
  'tg': 'Telangana',
  'telangana': 'Telangana',
  'ap': 'Andhra Pradesh',
  'andhra pradesh': 'Andhra Pradesh',
  'hr': 'Haryana',
  'haryana': 'Haryana',
  'pb': 'Punjab',
  'punjab': 'Punjab',
  'wb': 'West Bengal',
  'west bengal': 'West Bengal',
  'uk': 'Uttarakhand',
  'uttarakhand': 'Uttarakhand',
  'hp': 'Himachal Pradesh',
  'himachal pradesh': 'Himachal Pradesh',
  'br': 'Bihar',
  'bihar': 'Bihar',
  'jh': 'Jharkhand',
  'jharkhand': 'Jharkhand',
  'od': 'Odisha',
  'orissa': 'Odisha',
  'odisha': 'Odisha',
  'as': 'Assam',
  'assam': 'Assam',
  'ga': 'Goa',
  'goa': 'Goa',
  'ch': 'Chandigarh',
  'chandigarh': 'Chandigarh',
  'pan india': 'Pan India',
  'all india': 'Pan India',
  'nationwide': 'Pan India',
  'across india': 'Pan India'
};

export const CITY_TO_STATE = {
  'bhopal': 'Madhya Pradesh',
  'indore': 'Madhya Pradesh',
  'jabalpur': 'Madhya Pradesh',
  'ujjain': 'Madhya Pradesh',
  'gwalior': 'Madhya Pradesh',
  'pithampur': 'Madhya Pradesh',
  'mandideep': 'Madhya Pradesh',
  'dewas': 'Madhya Pradesh',
  'satna': 'Madhya Pradesh',
  'rewa': 'Madhya Pradesh',
  'sagar': 'Madhya Pradesh',
  'ratlam': 'Madhya Pradesh',
  'mumbai': 'Maharashtra',
  'pune': 'Maharashtra',
  'nagpur': 'Maharashtra',
  'nashik': 'Maharashtra',
  'aurangabad': 'Maharashtra',
  'chhatrapati sambhajinagar': 'Maharashtra',
  'thane': 'Maharashtra',
  'navi mumbai': 'Maharashtra',
  'kolhapur': 'Maharashtra',
  'solapur': 'Maharashtra',
  'pimpri-chinchwad': 'Maharashtra',
  'ahmedabad': 'Gujarat',
  'vadodara': 'Gujarat',
  'surat': 'Gujarat',
  'rajkot': 'Gujarat',
  'vapi': 'Gujarat',
  'ankleshwar': 'Gujarat',
  'bharuch': 'Gujarat',
  'gandhinagar': 'Gujarat',
  'sanand': 'Gujarat',
  'morbi': 'Gujarat',
  'jaipur': 'Rajasthan',
  'jodhpur': 'Rajasthan',
  'udaipur': 'Rajasthan',
  'kota': 'Rajasthan',
  'bhiwadi': 'Rajasthan',
  'ajmer': 'Rajasthan',
  'alwar': 'Rajasthan',
  'raipur': 'Chhattisgarh',
  'bhilai': 'Chhattisgarh',
  'bilaspur': 'Chhattisgarh',
  'korba': 'Chhattisgarh',
  'delhi': 'Delhi',
  'new delhi': 'Delhi',
  'noida': 'Uttar Pradesh',
  'greater noida': 'Uttar Pradesh',
  'ghaziabad': 'Uttar Pradesh',
  'kanpur': 'Uttar Pradesh',
  'lucknow': 'Uttar Pradesh',
  'agra': 'Uttar Pradesh',
  'varanasi': 'Uttar Pradesh',
  'meerut': 'Uttar Pradesh',
  'gurugram': 'Haryana',
  'gurgaon': 'Haryana',
  'faridabad': 'Haryana',
  'panipat': 'Haryana',
  'sonipat': 'Haryana',
  'ambala': 'Haryana',
  'ludhiana': 'Punjab',
  'jalandhar': 'Punjab',
  'amritsar': 'Punjab',
  'mohali': 'Punjab',
  'chandigarh': 'Chandigarh',
  'bengaluru': 'Karnataka',
  'bangalore': 'Karnataka',
  'mysuru': 'Karnataka',
  'mysore': 'Karnataka',
  'hubballi': 'Karnataka',
  'mangaluru': 'Karnataka',
  'belagavi': 'Karnataka',
  'chennai': 'Tamil Nadu',
  'coimbatore': 'Tamil Nadu',
  'madurai': 'Tamil Nadu',
  'hosur': 'Tamil Nadu',
  'tiruppur': 'Tamil Nadu',
  'salem': 'Tamil Nadu',
  'trichy': 'Tamil Nadu',
  'hyderabad': 'Telangana',
  'warangal': 'Telangana',
  'secunderabad': 'Telangana',
  'nizamabad': 'Telangana',
  'visakhapatnam': 'Andhra Pradesh',
  'vizag': 'Andhra Pradesh',
  'vijayawada': 'Andhra Pradesh',
  'guntur': 'Andhra Pradesh',
  'tirupati': 'Andhra Pradesh',
  'kochi': 'Kerala',
  'ernakulam': 'Kerala',
  'thiruvananthapuram': 'Kerala',
  'kozhikode': 'Kerala',
  'thrissur': 'Kerala',
  'kolkata': 'West Bengal',
  'howrah': 'West Bengal',
  'durgapur': 'West Bengal',
  'siliguri': 'West Bengal',
  'bhubaneswar': 'Odisha',
  'cuttack': 'Odisha',
  'rourkela': 'Odisha',
  'patna': 'Bihar',
  'ranchi': 'Jharkhand',
  'jamshedpur': 'Jharkhand',
  'dhanbad': 'Jharkhand',
  'guwahati': 'Assam',
  'haridwar': 'Uttarakhand',
  'rudrapur': 'Uttarakhand',
  'dehradun': 'Uttarakhand',
  'baddi': 'Himachal Pradesh',
  'solan': 'Himachal Pradesh',
  'panaji': 'Goa',
  'margao': 'Goa'
};

export const NEIGHBOURING_STATES = {
  'Madhya Pradesh': ['Uttar Pradesh', 'Rajasthan', 'Gujarat', 'Maharashtra', 'Chhattisgarh'],
  'Maharashtra': ['Gujarat', 'Madhya Pradesh', 'Chhattisgarh', 'Telangana', 'Karnataka', 'Goa'],
  'Gujarat': ['Rajasthan', 'Madhya Pradesh', 'Maharashtra'],
  'Rajasthan': ['Punjab', 'Haryana', 'Uttar Pradesh', 'Madhya Pradesh', 'Gujarat'],
  'Chhattisgarh': ['Madhya Pradesh', 'Uttar Pradesh', 'Jharkhand', 'Odisha', 'Telangana', 'Maharashtra'],
  'Uttar Pradesh': ['Uttarakhand', 'Himachal Pradesh', 'Haryana', 'Delhi', 'Rajasthan', 'Madhya Pradesh', 'Chhattisgarh', 'Jharkhand', 'Bihar'],
  'Delhi': ['Haryana', 'Uttar Pradesh'],
  'Haryana': ['Punjab', 'Himachal Pradesh', 'Uttarakhand', 'Uttar Pradesh', 'Delhi', 'Rajasthan', 'Chandigarh'],
  'Punjab': ['Jammu and Kashmir', 'Himachal Pradesh', 'Haryana', 'Rajasthan', 'Chandigarh'],
  'Karnataka': ['Maharashtra', 'Telangana', 'Andhra Pradesh', 'Tamil Nadu', 'Kerala', 'Goa'],
  'Tamil Nadu': ['Andhra Pradesh', 'Karnataka', 'Kerala', 'Puducherry'],
  'Telangana': ['Maharashtra', 'Chhattisgarh', 'Karnataka', 'Andhra Pradesh'],
  'Andhra Pradesh': ['Telangana', 'Chhattisgarh', 'Odisha', 'Tamil Nadu', 'Karnataka'],
  'Kerala': ['Karnataka', 'Tamil Nadu'],
  'West Bengal': ['Odisha', 'Jharkhand', 'Bihar', 'Sikkim', 'Assam'],
  'Odisha': ['West Bengal', 'Jharkhand', 'Chhattisgarh', 'Andhra Pradesh'],
  'Jharkhand': ['Bihar', 'Uttar Pradesh', 'Chhattisgarh', 'Odisha', 'West Bengal'],
  'Bihar': ['Uttar Pradesh', 'Jharkhand', 'West Bengal'],
  'Uttarakhand': ['Himachal Pradesh', 'Haryana', 'Uttar Pradesh'],
  'Himachal Pradesh': ['Jammu and Kashmir', 'Ladakh', 'Punjab', 'Haryana', 'Uttarakhand'],
  'Assam': ['West Bengal', 'Meghalaya', 'Arunachal Pradesh', 'Nagaland', 'Manipur', 'Mizoram', 'Tripura'],
  'Goa': ['Maharashtra', 'Karnataka']
};

export const REGION_GROUPS = {
  'central india': ['Madhya Pradesh', 'Chhattisgarh'],
  'western india': ['Gujarat', 'Maharashtra', 'Goa', 'Rajasthan'],
  'north india': ['Delhi', 'Haryana', 'Punjab', 'Uttar Pradesh', 'Rajasthan', 'Uttarakhand', 'Himachal Pradesh', 'Chandigarh'],
  'south india': ['Tamil Nadu', 'Karnataka', 'Kerala', 'Telangana', 'Andhra Pradesh', 'Puducherry'],
  'east india': ['West Bengal', 'Odisha', 'Bihar', 'Jharkhand'],
  'vidarbha': ['Maharashtra']
};

export function normaliseRegionName(raw) {
  if (!raw || typeof raw !== 'string') return '';
  const cleaned = raw.trim().toLowerCase().replace(/[.,]/g, '').replace(/\s+/g, ' ');
  if (STATE_ALIASES[cleaned]) return STATE_ALIASES[cleaned];
  if (CITY_TO_STATE[cleaned]) return CITY_TO_STATE[cleaned];
  const exactState = INDIAN_STATES.find((s) => s.toLowerCase() === cleaned);
  if (exactState) return exactState;
  return raw.trim();
}
