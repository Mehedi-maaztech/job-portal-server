const express = require('express');
const cors = require('cors');
require('dotenv').config()
const { MongoClient, ServerApiVersion, ObjectId } = require('mongodb');
const app = express();
const port = process.env.PORT || 5000;
app.use(cors());
app.use(express.json());

app.get('/', (req, res) => {
  res.send('Job Portal Server is running');
});


const uri = `mongodb+srv://${process.env.DB_USER}:${process.env.DB_PASSWORD}@cluster0.acg4kiv.mongodb.net/?appName=Cluster0`;

// Create a MongoClient with a MongoClientOptions object to set the Stable API version
const client = new MongoClient(uri, {
  serverApi: {
    version: ServerApiVersion.v1,
    strict: true,
    deprecationErrors: true,
  }
});

async function run() {
  try {
    // Connect the client to the server	(optional starting in v4.7)
    await client.connect();
    // Send a ping to confirm a successful connection
    // const usersCollection = client.db('jobPortal').collection('users');
    const jobsCollection = client.db('jobPortal').collection('jobs');
    const jobApplicationsCollection = client.db('jobPortal').collection('jobApplications');

    // jobs api
    app.post('/jobs', async (req, res) => {
      const job = req.body;
      const result = await jobsCollection.insertOne(job);
      res.send(result);
    });

    app.get('/jobs', async (req, res) => {
      const cursor = await jobsCollection.find().toArray();
      res.send(cursor);
    });

    app.get('/jobs/:id', async (req, res) => {
      const id = req.params.id;
      const query = { _id: new ObjectId(id) };
      const job = await jobsCollection.findOne(query);
      res.send(job);
    });

    // job applications api 
    app.post('/job-application', async (req, res) => {
      const jobApplication = req.body;
      const result = await jobApplicationsCollection.insertOne(jobApplication);
      res.send(result);
    });

    app.get('/job-application', async (req, res) => {
      const email = req.query.email;
      let query = {};
      if (email) {
        query = { applicantEmail: email };
      }
      const result = await jobApplicationsCollection.find(query).toArray();

      // less recomended way to aggregate data from two collections
      for (const application of result) {
        const jobId = application.jobId;
        const job = await jobsCollection.findOne({ _id: new ObjectId(jobId) });
        if (job) {
          application.jobTitle = job?.title;
          application.jobCompany = job?.company;
          application.companyLogo = job?.company_logo;
        }
      }
      res.send(result);
    });

    app.delete('/job-application/:id', async (req, res) => {
      const id = req.params.id;
      const query = { _id: new ObjectId(id) };
      const result = await jobApplicationsCollection.deleteOne(query);
      res.send(result);
    });
    
    await client.db("admin").command({ ping: 1 });
    console.log("Pinged your deployment. You successfully connected to MongoDB!");
  } finally {
    // Ensures that the client will close when you finish/error
    // await client.close();
  }
}
run().catch(console.dir);

app.listen(port, () => {
  console.log(`Server is listening at http://localhost:${port}`);
});