// requre
const express = require('express')
const app = express()
const port = process.env.PORT || 3000;
const cors = require('cors');
require('dotenv').config();
const cookieParser = require('cookie-parser');

//middle ware
app.use(cors({
    origin: ['https://ph-assignment-11-56f1e.web.app', 'https://your-frontend.vercel.app'], // ✅ Frontend URL
    credentials: true
}));
app.use(express.json());
app.use(cookieParser());

//custom middle ware


//mongodb
const { MongoClient, ServerApiVersion, ObjectId } = require('mongodb');
const uri = `mongodb+srv://${process.env.DB_USER}:${process.env.DB_PASS}@cluster0.q5x5vkb.mongodb.net/?retryWrites=true&w=majority&appName=Cluster0`;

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

//main apis
    app.get('/', (req, res) => {
    res.send('Hello World!')
    })

  // products related api
    const productsCollection = client.db('ph_assignment_12').collection('products'); // set collecton,
    //dynamic get api
    app.get('/products', async (req, res) => {
        try {
            const { search, category, offer, sort } = req.query;
            const query = {};

            // 🟡 Filter: search by name (case-insensitive)
            if (search) {
            query.name = { $regex: search, $options: 'i' };
            }

            // 🟡 Filter: by category
            if (category) {
            query.category = category;
            }

            // 🟡 Filter: only offer products
            if (offer === 'true') {
            query.offer = true;
            }

            // 🟡 Filter by seller email
            if (sellerEmail) {
              query.sellerEmail = sellerEmail;
            }

            // 🔵 Sorting logic
            let sortOption = {};
            if (sort === 'price_asc') {
            sortOption.price = 1;
            } else if (sort === 'price_desc') {
            sortOption.price = -1;
            }

            const products = await productsCollection
            .find(query)
            .sort(sortOption)
            .toArray();

            res.send(products);
        } catch (error) {
            console.error('Failed to fetch products:', error);
            res.status(500).send({ message: 'Internal Server Error' });
        }
    });

    //Details api
    app.get('/products/:id', async (req, res) => {
        try {
            const id = req.params.id;
            const product = await productsCollection.findOne({ _id: new ObjectId(id) });

            if (!product) {
            return res.status(404).send({ message: 'Product not found' });
            }

            res.send(product);
        } catch (error) {
            console.error('Failed to fetch product by ID:', error);
            res.status(500).send({ message: 'Internal Server Error' });
        }
    });

    // POST a new product
    app.post('/products', async (req, res) => {
        try {
            const product = req.body;
            const result = await productsCollection.insertOne(product);
            res.send(result);
        } catch (error) {
            console.error('Failed to insert product:', error);
            res.status(500).send({ message: 'Internal Server Error' });
        }
    });

    //DELETE product
    app.delete('/products/:id', async (req, res) => {
        try {
            const id = req.params.id;
            const query = { _id: new ObjectId(id) };

            const result = await productsCollection.deleteOne(query);

            if (result.deletedCount === 0) {
            return res.status(404).send({ message: 'Product not found or already deleted' });
            }

            res.send({ message: 'Product deleted successfully', deletedId: id });
        } catch (error) {
            console.error('Failed to delete product:', error);
            res.status(500).send({ message: 'Internal Server Error' });
        }
    });



    // Send a ping to confirm a successful connection
    await client.db("admin").command({ ping: 1 });
    console.log("Pinged your deployment. You successfully connected to MongoDB!");
  } finally {
    // Ensures that the client will close when you finish/error
    // await client.close();
  }
}
run().catch(console.dir);


app.listen(port, () => {
  console.log(`from pharma srever ${port}`)
})
