// Portfolio content. Projects are ordered by implementation scope and technical complexity.
window.portfolioContent = {
  "cases": {
    "knowledge": {
      "title": "Knowledge Store",
      "subtitle": "From fragmented information to governed answers.",
      "context": "Deutsche Bank · Regulatory and Cross Product (dbSleuth)",
      "problem": "Enterprise knowledge was spread across repositories, Confluence pages, and documents. I identified a division wide discovery gap and independently architected a retrieval platform to connect those sources.",
      "approach": "I owned delivery from ideation to deployment on Google Kubernetes Engine in five weeks. Asynchronous, multithreaded ingestion uses GCS staging, content hashing, and incremental indexing to avoid redundant embeddings. PostgreSQL and pgvector combine with Reciprocal Rank Fusion for hybrid retrieval, while Redis provides semantic caching. REST APIs deliver natural language queries and citation backed responses.",
      "governance": "User level retrieval permissions, classifier based jailbreak detection, and output level PII redaction support enterprise AI governance. Docker, Helm, automated CI/CD, and scheduled GitHub Actions support delivery and ingestion.",
      "metrics": [
        [
          "4,200+",
          "Files collected"
        ],
        [
          "53",
          "Repositories connected"
        ],
        [
          "2,020",
          "Confluence pages"
        ],
        [
          "7+",
          "File formats supported"
        ]
      ],
      "outcome": "Delivered a production enterprise RAG platform in five weeks, with incremental ingestion, hybrid retrieval, and access aware responses.",
      "stack": [
        "Python",
        "PostgreSQL",
        "pgvector",
        "Redis",
        "GCS",
        "GKE",
        "Docker",
        "Helm"
      ]
    },
    "agents": {
      "title": "Governed agentic workflows",
      "subtitle": "Putting AI to work across the software delivery lifecycle.",
      "context": "Deutsche Bank · Regulatory and Cross Product (dbSleuth)",
      "problem": "Enterprise AI adoption needs reusable workflows, reliable tool integration, and appropriate human oversight. My work focused on bringing those pieces together for technical and business users.",
      "approach": "I designed and scaled 25+ reusable AI skills using MCP, hybrid RAG, REST APIs, and human in the loop controls. These skills automate enterprise SDLC workflows while keeping verification and governance part of the process.",
      "governance": "I supported adoption through all hands presentations, technical demonstrations, and knowledge transfer sessions, establishing a continuous feedback loop for iteration. The work supported spec driven development readiness across 175 repositories and delivery of 1,000+ Jira items.",
      "metrics": [
        [
          "25+",
          "Governed AI skills"
        ],
        [
          "48",
          "Jira stories verified"
        ],
        [
          "102",
          "Dependency links verified"
        ],
        [
          "<13 min",
          "For the story/link workflow"
        ]
      ],
      "outcome": "Enabled creation and verification of 48 Jira stories and 102 dependency links in under 13 minutes, with zero reported issues in that workflow. Led AI adoption across 200+ technical and business users.",
      "stack": [
        "MCP",
        "Hybrid RAG",
        "REST APIs",
        "Human in the loop",
        "Jira",
        "OpenSpec"
      ]
    },
    "evaluation": {
      "title": "AI developer experience",
      "subtitle": "Making AI quality measurable at bank wide scale.",
      "context": "Deutsche Bank · AI DevX / AI Enablement",
      "problem": "Coding assistants used by 16,000+ people require consistent evaluation of correctness, safety, and context fidelity, alongside visibility into adoption and cost.",
      "approach": "I designed an evaluation framework with 10+ LLM as a Judge and deterministic pipelines, automated multi turn regression testing, and BDD workflows. Grafana tracks 20+ safety and performance metrics. I also integrated LiteLLM, mandatory API cost tagging, and Langfuse observability into the SDK for provider agnostic model access and distributed tracing.",
      "governance": "Evaluations cover injection attacks, context fidelity, and code correctness. The SDK work enables agent telemetry, token monitoring, and cost attribution across 20+ services and 50+ users.",
      "metrics": [
        [
          "16,000+",
          "Coding assistant users"
        ],
        [
          "20M+",
          "Jira stories analyzed"
        ],
        [
          "96.8%",
          "Adoption classifier F1 score"
        ],
        [
          "13%",
          "Potential infrastructure cost reduction"
        ]
      ],
      "outcome": "Analyzed AI adoption with a tree based classifier and identified an opportunity for a 13% reduction in AI infrastructure costs. This is an identified opportunity, rather than a claim of realized savings.",
      "stack": [
        "LiteLLM",
        "Langfuse",
        "Grafana",
        "LLM as a Judge",
        "BDD",
        "Classification"
      ]
    }
  },
  "skills": [
    [
      "ai",
      "AI and machine learning",
      [
        "Agentic AI",
        "RAG",
        "Context Engineering",
        "LLM Evaluation",
        "Vector Embeddings",
        "Supervised and Unsupervised Learning"
      ]
    ],
    [
      "ai",
      "Models and frameworks",
      [
        "PyTorch",
        "TensorFlow",
        "Keras",
        "Hugging Face",
        "LangChain",
        "LangGraph",
        "Google ADK",
        "LiteLLM"
      ]
    ],
    [
      "engineering",
      "Languages",
      [
        "Python",
        "SQL",
        "Java",
        "JavaScript",
        "MATLAB"
      ]
    ],
    [
      "cloud",
      "Cloud and delivery",
      [
        "GCP",
        "Terraform",
        "Docker",
        "Kubernetes",
        "Jenkins",
        "Airflow",
        "Spark / PySpark",
        "Hadoop",
        "Databricks",
        "Artifactory"
      ]
    ],
    [
      "cloud",
      "Observability and MLOps",
      [
        "Langfuse",
        "OpenTelemetry",
        "MLflow",
        "Grafana"
      ]
    ],
    [
      "data",
      "Data and storage",
      [
        "PostgreSQL",
        "pgvector",
        "Redis",
        "BigQuery",
        "AlloyDB",
        "Cloud SQL",
        "MySQL",
        "MongoDB",
        "SQL Server / T SQL",
        "Snowflake"
      ]
    ],
    [
      "engineering",
      "Tools and protocols",
      [
        "MCP",
        "OpenSpec",
        "Jira",
        "Confluence",
        "Postman",
        "Dialogflow",
        "Selenium",
        "GitLab CI/CD",
        "Linux"
      ]
    ],
    [
      "vision",
      "Computer vision and robotics",
      [
        "OpenCV",
        "Open3D",
        "ROS / ROS 2",
        "RTAB MAP",
        "Nav2",
        "AMCL",
        "YOLO",
        "Gazebo",
        "rviz",
        "LiDAR",
        "3D Reconstruction"
      ]
    ],
    [
      "data",
      "Analytics and visualization",
      [
        "pandas",
        "NumPy",
        "SciPy",
        "Scikit learn",
        "Tableau",
        "Power BI",
        "Excel",
        "Streamlit",
        "Plotly",
        "Matplotlib",
        "Seaborn"
      ]
    ]
  ],
  "projects": [
    {
      "id": "gpt",
      "category": "ai",
      "title": "Language model from scratch",
      "kind": "Academic project",
      "description": "Built a GPT style text generation pipeline on OpenWebText, including vocabulary extraction and memory mapped text retrieval.",
      "stack": [
        "Python",
        "GPT",
        "OpenWebText"
      ]
    },
    {
      "id": "passengers",
      "category": "vision",
      "title": "Passenger detection in bus transport",
      "kind": "Undergraduate final year project",
      "description": "Collected aerial camera views in Mumbai buses and trained YOLOv5 for passenger detection. Used region of interest masking to reduce over counting and displayed crowd information in an app.",
      "stack": [
        "YOLOv5",
        "Raspberry Pi",
        "OpenCV"
      ]
    },
    {
      "id": "edge",
      "category": "vision",
      "title": "Deep compression for edge devices",
      "kind": "Academic project",
      "description": "Explored VGG 16 compression on CIFAR 10 using layer sensitivity analysis, pruning, K means quantization, and Huffman encoding.",
      "stack": [
        "PyTorch",
        "Model Compression",
        "CIFAR 10"
      ]
    },
    {
      "id": "gan",
      "category": "vision",
      "title": "Pruning generative networks",
      "kind": "Academic project",
      "description": "Pruned generator and discriminator layers in DCGAN models trained on CIFAR 10 and Fashion MNIST, studying sparsity alongside image quality.",
      "stack": [
        "DCGAN",
        "Pruning",
        "Generative Models"
      ]
    },
    {
      "id": "simclr",
      "category": "vision",
      "title": "Self supervised image representations",
      "kind": "Academic project",
      "description": "Implemented SimCLR with PyTorch Lightning to study image feature representation against supervised baselines.",
      "stack": [
        "SimCLR",
        "PyTorch Lightning",
        "Computer Vision"
      ]
    },
    {
      "id": "terrain",
      "category": "ml",
      "title": "Terrain identification from wearable sensors",
      "kind": "Academic research project",
      "description": "Used accelerometer and gyroscope time series to identify terrain for a prosthetic leg application. Explored LSTM models, sliding windows, interpolation, and class imbalance.",
      "stack": [
        "LSTM",
        "Time Series",
        "Sensor Data"
      ]
    },
    {
      "id": "retina",
      "category": "vision",
      "title": "Retinal disorder classification",
      "kind": "Published research · 2021",
      "description": "Designed a deep CNN for four category OCT retinal disorder classification using pooling, dropout, undersampling, and image augmentation.",
      "stack": [
        "TensorFlow",
        "Keras",
        "Medical Imaging"
      ]
    },
    {
      "id": "metrology",
      "category": "vision",
      "title": "Single view metrology",
      "kind": "Academic project",
      "description": "Reconstructed spatial dimensions and a 3D projection from a single image using vanishing points, homography, and world to image transforms; mapped object planes in Blender.",
      "stack": [
        "OpenCV",
        "3D Geometry",
        "Blender"
      ]
    },
    {
      "id": "pyramid",
      "category": "vision",
      "title": "Interactive pyramid blending",
      "kind": "Academic project",
      "description": "Implemented Gaussian and Laplacian pyramid blending with custom convolution, padding, and sampling functions. Built a Tkinter interface for selecting image masks.",
      "stack": [
        "OpenCV",
        "Tkinter",
        "Image Processing"
      ]
    },
    {
      "id": "kalman",
      "category": "ml",
      "title": "Kalman filtering and state estimation",
      "kind": "Academic project",
      "description": "Modeled a constant velocity dynamical system with noisy measurements in MATLAB, calculating Kalman gain, state estimates, and instantaneous mean squared error.",
      "stack": [
        "MATLAB",
        "Signal Processing",
        "State Estimation"
      ]
    },
    {
      "id": "speech",
      "category": "ml",
      "title": "Native and non native English speech",
      "kind": "Published research · 2021",
      "description": "Compared CNN and classical machine learning approaches for speech classification as a foundation for accent conversion research.",
      "stack": [
        "CNN",
        "Speech Classification",
        "Scikit learn"
      ]
    },
    {
      "id": "articles",
      "category": "ai",
      "title": "Scientific article text classification",
      "kind": "Academic / data challenge",
      "description": "Compared LSTM, Naive Bayes, and XGBoost approaches on scientific article data, exploring text preprocessing, tokenization, and category prediction.",
      "stack": [
        "TensorFlow",
        "Keras",
        "NLP"
      ]
    },
    {
      "id": "insurance",
      "category": "ml",
      "title": "Automobile insurance fraud detection",
      "kind": "Academic project",
      "description": "Benchmarked seven ML algorithms with exploratory analysis and feature engineering to identify potentially fraudulent claims.",
      "stack": [
        "Python",
        "Logistic Regression",
        "LDA"
      ]
    },
    {
      "id": "credit",
      "category": "ml",
      "title": "Credit fraud detection",
      "kind": "Academic project",
      "description": "Explored imbalanced classification with logistic regression, GridSearchCV, PCA, and t SNE to identify patterns associated with fraudulent transactions.",
      "stack": [
        "Scikit learn",
        "Classification",
        "Imbalanced Data"
      ]
    },
    {
      "id": "rain",
      "category": "ml",
      "title": "Rainfall prediction",
      "kind": "Published research · 2021",
      "description": "Compared machine learning and ensemble approaches, including MLP and XGBoost, with preprocessing and missing value imputation.",
      "stack": [
        "XGBoost",
        "MLP",
        "Predictive Modeling"
      ]
    },
    {
      "id": "ltv",
      "category": "data",
      "title": "Customer lifetime value and segmentation",
      "kind": "Academic project",
      "description": "Explored customer churn, future purchase behavior, and customer segments using XGBoost and K means on a retail dataset.",
      "stack": [
        "XGBoost",
        "K means",
        "Customer Analytics"
      ]
    },
    {
      "id": "farm",
      "category": "ml",
      "title": "AI Farm crop recommendation",
      "kind": "Published research · 2021",
      "description": "Modeled soil composition and environmental factors to recommend suitable crops, including an XGBoost based approach.",
      "stack": [
        "XGBoost",
        "Tabular ML",
        "Agriculture"
      ]
    },
    {
      "id": "mcq",
      "category": "ai",
      "title": "Study question generator",
      "kind": "Personal project",
      "description": "Built a Streamlit application that generates multiple choice questions from PDFs and text using the OpenAI API and LangChain; used it to review course material.",
      "stack": [
        "Streamlit",
        "LangChain",
        "OpenAI API"
      ]
    },
    {
      "id": "covid",
      "category": "data",
      "title": "Pandemic trends and visualization",
      "kind": "Academic project",
      "description": "Used SQL joins, CTEs, and window functions to analyze COVID 19 data; transformed data with PySpark and visualized patterns in Tableau.",
      "stack": [
        "SQL",
        "PySpark",
        "Tableau"
      ]
    },
    {
      "id": "cotton",
      "category": "vision",
      "title": "Cotton fiber image analysis",
      "kind": "Exploratory academic project",
      "description": "Prepared imagery and bounding box crops for automated cotton diameter measurement, exploring a CNN based estimation approach.",
      "stack": [
        "OpenCV",
        "NumPy",
        "TensorFlow"
      ]
    },
    {
      "id": "housing",
      "category": "data",
      "title": "Nashville housing data cleaning",
      "kind": "Academic project",
      "description": "Cleaned more than 60,000 housing records with SQL, standardizing dates, populating and parsing addresses, and removing duplicate records.",
      "stack": [
        "SQL",
        "Data Quality",
        "Data Cleaning"
      ]
    },
    {
      "id": "movies",
      "category": "data",
      "title": "Movie data exploratory analysis",
      "kind": "Academic project",
      "description": "Cleaned and explored a dataset of 6,000+ movies using pandas and Matplotlib to understand structure, attributes, and relationships.",
      "stack": [
        "pandas",
        "Matplotlib",
        "EDA"
      ]
    }
  ],
  "publications": [
    {
      "project": "retina",
      "title": "Multi label classification of Retinal Disorders in Optical Coherence Tomography using Deep Learning",
      "venue": "International Conference on Electronics and Communication Systems",
      "year": "2021",
      "url": "https://doi.org/10.1109/ICESC51422.2021.9532711"
    },
    {
      "project": "speech",
      "title": "Native and Non Native English Speech Classification: A Premise to Accent Conversion",
      "venue": "International Conference on Electrical, Computer and Communication Technologies",
      "year": "2021",
      "url": "https://ieeexplore.ieee.org/author/37088974843"
    },
    {
      "project": "farm",
      "title": "AI Farm: A crop recommendation system",
      "venue": "International Conference on Advances in Computing and Communications",
      "year": "2021",
      "url": "https://ieeexplore.ieee.org/author/37088974843"
    },
    {
      "project": "rain",
      "title": "Rainfall Prediction: Analysis of Machine Learning Algorithms and Ensemble Techniques",
      "venue": "International Conference on Signal Processing and Communication",
      "year": "2021",
      "url": "https://doi.org/10.1109/ICSC53193.2021.9673275"
    }
  ]
};
