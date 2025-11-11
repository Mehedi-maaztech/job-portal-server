const express = require('express');
const cors = require('cors');
require('dotenv').config()
const { MongoClient, ServerApiVersion, ObjectId } = require('mongodb');
const jwt = require('jsonwebtoken');
const cookieParser = require('cookie-parser');
const app = express();
const port = process.env.PORT || 5000;
app.use(express.json());
app.use(cookieParser());
app.use(cors({
  origin: 'http://localhost:5173',
  credentials: true
}));

app.get('/', (req, res) => {
  res.send('Job Portal Server is running');
});

const logger = (req, res, next) => {
  console.log('inside the logger');
  next();
}
// const verfyToken = (req, res, next) => {
//   // console.log('inside verify token middleware', req.cookies);
//   const token = req?.cookies?.token;

//   if (!token) {
//     return res.status(401).send({ meesage: 'Unauthorized Entry' })
//   }
//   jwt.verify(token, process.env.ACCESS_TOKEN, (err, decoded) => {
//     if(err){
//       return res.status(401).send({message: 'Unauthorized Entry'})
//     }

//     next();
//   })
  
// }

const verfyToken = (req, res, next) => {
  const token = req?.cookies?.token;

  if(!token){
    return res.status(401).send({message: "Unauthorized Access"});
  }

  jwt.verify(token, process.env.ACCESS_TOKEN, (err, decoded) => {
    if(err){
      return res.status(401).send({message: "Unauthorized Access"});
    }
    req.user = decoded;
    next();
  })
}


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

    // Auth related api 
    // app.post('/jwt', async (req, res) => {
    //   const user = req.body;
    //   const token = jwt.sign(user, process.env.JWT_SECRET, { expiresIn: '1h' });
    //   res
    //     .cookie('token', token, {
    //       httpOnly: true,
    //       secure: false, //http://localhost:5173/auth/signin
    //     })
    //     .send({ success: true });
    // })

    app.post('/jwt', async (req, res) => {
      const user = req.body;
      const token = jwt.sign(user, process.env.ACCESS_TOKEN, { expiresIn: '1d' });
      res
        .cookie('token', token, {
          httpOnly: true,
          secure: false
        })
        .send({ success: true })

    })
    // users api
    app.get('/users', async (req, res) => {
      const result = await usersCollection.find().toArray();
      res.send(result);
    });

    app.post('/users', async (req, res) => {
      const user = req.body;
      const result = await usersCollection.insertOne(user);
      res.send(result);
    });

    // jobs api
    app.post('/jobs', async (req, res) => {
      const job = req.body;
      const result = await jobsCollection.insertOne(job);
      res.send(result);
    });

    app.get('/jobs',logger, verfyToken, async (req, res) => {
      const email = req.query.email;
      let query = {};
      console.log('job cookies', req.cookies)
      if (email) {
        query = { hr_email: email };
      }
      const jobs = await jobsCollection.find(query).toArray();
      res.send(jobs);
    });

    app.get('/jobs/limit', async (req, res) => {
      const result = await jobsCollection.find().sort({ _id: -1 }).limit(6).toArray();
      res.send(result);
    });

    // app.get('/jobs', async (req, res) => {
    //   const result = await jobsCollection.find().toArray();
    //   res.send(result);  
    // });

    app.get('/jobs/:id', async (req, res) => {
      const id = req.params.id;
      const query = { _id: new ObjectId(id) };
      const job = await jobsCollection.findOne(query);
      res.send(job);
    });

    // job applications api 
    // create a job application
    app.post('/job-application', async (req, res) => {
      const jobApplication = req.body;
      const result = await jobApplicationsCollection.insertOne(jobApplication);

      // less recomended way to aggregate data from two collections
      const jobId = jobApplication.jobId;
      const job = await jobsCollection.findOne({ _id: new ObjectId(jobId) });
      let count = 0;
      if (job.applicantsCount) {
        count = job.applicantsCount + 1;
      }
      else {
        count = 1;
      }

      // update applicants count in jobs collection
      const filter = { _id: new ObjectId(jobId) };
      const updateDoc = {
        $set: {
          applicantsCount: count
        },
      };
      const updateResult = await jobsCollection.updateOne(filter, updateDoc);
      res.send(result);
    });

    // search job applications by applicant email
    app.get('/job-application', verfyToken, async (req, res) => {
      const email = req.query.email;
      let query = {};
      if (email) {
        query = { applicantEmail: email };
      }
      console.log('job-application cookies', req.cookies);
      if(req.user.email !== req.query.email){
        return res.status(403).send({message: "Forbidden Access"})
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

    // patch request to update job application status
    app.patch('/job-application/:id', async (req, res) => {
      const id = req.params.id;
      const status = req.body.status;
      const filter = { _id: new ObjectId(id) };
      const updateDoc = {
        $set: {
          status: status
        },
      }
      const result = await jobApplicationsCollection.updateOne(filter, updateDoc);
      res.send(result);
    });

    app.delete('/job-application/:id', async (req, res) => {
      const id = req.params.id;
      console.log('my postedjob cookied', req.cookies);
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