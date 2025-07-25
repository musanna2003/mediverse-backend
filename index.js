// requre
const express = require('express')
const app = express()
const port = process.env.PORT || 3000;
const cors = require('cors');
require('dotenv').config();
const cookieParser = require('cookie-parser');

//middle ware
// app.use(cors({
//     origin: ['https://ph-assignment-11-56f1e.web.app', 'https://your-frontend.vercel.app'], // ✅ Frontend URL
//     credentials: true
// }));
app.use(cors());
app.use(express.json());
app.use(cookieParser());

//functions
const jwt = require('jsonwebtoken');

// function generateToken(user) {
//   return jwt.sign(
//     { email: user.email, role: user.role }, // you can include user ID or role
//     process.env.JWT_SECRET,
//     { expiresIn: process.env.JWT_EXPIRES_IN }
//   );
// }

//custom middle ware

function verifyToken(req, res, next) {
  const authHeader = req.headers.authorization;

  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return res.status(401).json({ message: 'Unauthorized' });
  }

  const token = authHeader.split(' ')[1];

  try {
    const decoded = jwt.verify(token, process.env.JWT_SECRET);
    req.user = decoded; // add user data to request
    next();
  } catch (err) {
    return res.status(403).json({ message: 'Forbidden' });
  }
}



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

  // JWT
    // Example endpoint to generate a token
    app.post('/jwt', async (req, res) => {
      const { email } = req.body;

      const user = await usersCollection.findOne({ email });
      if (!user) return res.status(404).send({ message: 'User not found' });

      const token = jwt.sign({ email: user.email, role: user.role }, process.env.JWT_SECRET, {
        expiresIn: '1d',
      });

      res.send({ token }); // send token to frontend
    });


  // products related api
    const productsCollection = client.db('ph_assignment_12').collection('products'); // set collecton,
    //dynamic get api
    app.get('/products', async (req, res) => {
        try {
            const { search, category, offer, sort,sellerEmail } = req.query;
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
              query.discount = { $gt: 0 }; // Get products with a discount > 0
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
    app.post('/products', verifyToken, async (req, res) => {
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
    app.delete('/products/:id', verifyToken, async (req, res) => {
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

    //PATCH api
    app.patch('/products/:id', verifyToken, async (req, res) => {
      try {
        const id = req.params.id;
        const updatedProduct = req.body;

        const filter = { _id: new ObjectId(id) };
        const updateDoc = {
          $set: updatedProduct, // Will update only the fields sent in the request
        };

        const result = await productsCollection.updateOne(filter, updateDoc);

        if (result.matchedCount === 0) {
          return res.status(404).send({ message: 'Product not found' });
        }

        res.send({
          message: 'Product updated successfully',
          modifiedCount: result.modifiedCount,
        });
      } catch (error) {
        console.error('Failed to update product:', error);
        res.status(500).send({ message: 'Internal Server Error' });
      }
    });



 //user collection
   const usersCollection = client.db('ph_assignment_12').collection('users');
    // POST api
    app.post('/users', async (req, res) => {
      const user = req.body;
      const existing = await usersCollection.findOne({ email: user.email });

      if (existing) {
        return res.send({ message: 'User already exists' });
      }

      const result = await usersCollection.insertOne(user);
      res.send(result);
    });

    // GET all
    app.get('/users', verifyToken, async (req, res) => {
      const { role } = req.query;
      const users = await usersCollection.find().toArray();
      res.send(users);
    });

    
    
    // Get user by email
    app.get('/users/profile', verifyToken, async (req, res) => {
      const { email } = req.query;
      if (!email) return res.status(400).send({ message: 'Email is required' });

      const user = await usersCollection.findOne({ email });
      if (user) return res.send(user);

      res.status(404).send({ message: 'User not found' });
    });

    // Update user info
    app.put('/users/update', verifyToken, async (req, res) => {
      try {
        const { email, _id, ...updates } = req.body; // explicitly exclude _id
        const result = await usersCollection.updateOne(
          { email },
          { $set: updates }
        );
        res.send(result);
      } catch (error) {
        console.error('Update error:', error);
        res.status(500).send({ message: 'Internal Server Error' });
      }
    });

  //Sellers cillection
    const sellersCollection = client.db('ph_assignment_12').collection('sellers'); 
    //POST Sellers
    app.post('/sellers', verifyToken, async (req, res) => {
      try {
        const seller = req.body;

        // Check if the seller already exists
        const exists = await sellersCollection.findOne({ email: seller.email });

        if (exists) {
          return res.status(409).send({ message: "Seller already exists" });
        }

        const result = await sellersCollection.insertOne(seller);
        res.send(result); // result.insertedId can be used on frontend
      } catch (error) {
        console.error("Error saving seller:", error);
        res.status(500).send({ message: "Internal server error" });
      }
    });

    //GET api
    app.get('/seller', verifyToken, async (req, res) => {
      const { state } = req.query;
      const query = state ? { state } : {};
      const sellers = await sellersCollection.find(query).toArray();
      res.send(sellers);
    });

    //DELETE api
    app.delete('/seller/:email', verifyToken, async (req, res) => {
      const email = req.params.email;

      try {
        const result = await sellersCollection.deleteOne({ email });

        if (result.deletedCount > 0) {
          res.send({ success: true, message: 'Seller deleted successfully' });
        } else {
          res.status(404).send({ success: false, message: 'Seller not found' });
        }
      } catch (err) {
        console.error('Delete error:', err);
        res.status(500).send({ success: false, message: 'Internal Server Error' });
      }
    });

    //PUT seller
    app.put('/seller/state', verifyToken, async (req, res) => {
      try {
        const { email, state } = req.body;

        if (!email || !state) {
          return res.status(400).send({ success: false, message: 'Email and state are required.' });
        }

        const result = await sellersCollection.updateOne(
          { email },
          { $set: { state } }
        );

        if (result.modifiedCount > 0) {
          res.send({ success: true, message: 'Seller state updated successfully.' });
        } else {
          res.status(404).send({ success: false, message: 'Seller not found or already updated.' });
        }
      } catch (error) {
        console.error('Error updating seller state:', error);
        res.status(500).send({ success: false, message: 'Internal Server Error' });
      }
    });

  // cart related api//
    // GET api for cart//
    app.get('/cart', verifyToken, async (req, res) => {
      try {
        const email = req.query.email;

        if (!email) {
          return res.status(400).send({ error: 'Email is required' });
        }

        // Get user from DB
        const user = await usersCollection.findOne({ email });
        if (!user || !Array.isArray(user.cart)) {
          return res.status(404).send({ error: 'User or cart not found' });
        }

        const cartItems = user.cart; // Expected format: [{ p_id: "...", qty: 2 }]

        // Validate and convert product IDs
        const isValidObjectId = (id) =>
          typeof id === 'string' && /^[0-9a-fA-F]{24}$/.test(id);

        const validProductIds = cartItems
          .map(item => item?.p_id)
          .filter(id => isValidObjectId(id))
          .map(id => new ObjectId(id));

        // Fetch products from DB
        const products = await productsCollection.find({
          _id: { $in: validProductIds }
        }).toArray();

        // Attach quantity from cart to products
        const cartWithDetails = products.map(product => {
          const item = cartItems.find(i =>
            i?.p_id?.toString() === product?._id?.toString()
          );
          return {
            ...product,
            qty: item?.qty || 1
          };
        });

        res.send(cartWithDetails);
      } catch (error) {
        console.error("❌ /cart error:", error.message);
        res.status(500).send({ error: 'Server error' });
      }
    });
    // POST cart//
    app.post('/cart', verifyToken, async (req, res) => {
      try {
        const { email, p_id, qty } = req.body;

        if (!email || !p_id) {
          return res.status(400).send({ error: 'Email and product ID are required.' });
        }

        const result = await usersCollection.updateOne(
          { email },
          { $push: { cart: { p_id, qty } } }
        );

        res.send({ message: 'Added to cart', result });
      } catch (error) {
        console.error('❌ Add to cart failed:', error);
        res.status(500).send({ error: 'Internal server error' });
      }
    });
    //DELETE cart
    app.delete('/cart', verifyToken, async (req, res) => {
      try {
        const { email, productId } = req.query;

        if (!email) {
          return res.status(400).send({ error: 'Email is required' });
        }

        const user = await usersCollection.findOne({ email });
        if (!user) {
          return res.status(404).send({ error: 'User not found' });
        }

        // If productId is given, remove only that item
        if (productId) {
          await usersCollection.updateOne(
            { email },
            { $pull: { cart: { p_id: productId } } }
          );
          return res.send({ message: 'Item removed from cart' });
        }

        // Otherwise, clear the whole cart
        await usersCollection.updateOne(
          { email },
          { $set: { cart: [] } }
        );
        res.send({ message: 'Cart cleared' });

      } catch (error) {
        console.error('Delete cart error:', error);
        res.status(500).send({ error: 'Server error' });
      }
    });


// PAYMENT api
    const stripe = require('stripe')(process.env.STRIPE_KEY); // your secret key

    app.post('/create-payment-intent', async (req, res) => {
      const { amount } = req.body; // amount in BDT (not paisa)

      try {
        const paymentIntent = await stripe.paymentIntents.create({
          amount: Math.round(amount * 100), // Stripe uses cents/poisha
          currency: 'bdt',
          payment_method_types: ['card'],
        });

        res.send(paymentIntent.client_secret);
      } catch (err) {
        console.error('Stripe error:', err);
        res.status(500).send({ error: 'Payment failed' });
      }
    });


    // order api//
    //ordere collection
    const ordersCollection = client.db('ph_assignment_12').collection('orders');
    //Post api
    app.post('/orders', verifyToken, async (req, res) => {
      try {
        const orders = req.body;

        // 🛑 Validate: must be an array and contain valid fields
        if (!Array.isArray(orders) || orders.length === 0) {
          return res.status(400).send({ error: 'Invalid orders data' });
        }

        // Optional: Basic validation for each order object
        for (const order of orders) {
          if (
            !order.userEmail ||
            !order.sellerEmail ||
            !order.productId ||
            !order.productName ||
            !order.qty ||
            !order.price ||
            !order.subtotal ||
            !order.paymentId ||
            !order.orderDate
          ) {
            return res.status(400).send({ error: 'Missing required order fields' });
          }

          // Add payment status
          order.paymentStatus = 'pending';

        }

        // ✅ Insert all orders at once
        const result = await ordersCollection.insertMany(orders);
        res.send({ success: true, insertedCount: result.insertedCount });
      } catch (error) {
        console.error('Order save error:', error);
        res.status(500).send({ error: 'Server error while saving orders' });
      }
    });

    //admin payment accept related api
    app.get('/payments', verifyToken, async (req, res) => {
      try {
        const payments = await ordersCollection.find().toArray();
        res.send(payments);
      } catch (err) {
        res.status(500).send({ error: 'Failed to fetch payments' });
      }
    });

    // Get all sales
    app.get('/sales', verifyToken, async (req, res) => {
      try {
        const { startDate, endDate } = req.query;
        const query = {};

        const start = new Date(startDate);
        const end = new Date(endDate);

        if (!isNaN(start) && !isNaN(end)) {
          query.orderDate = {
            $gte: start,
            $lte: end
          };
        }

        const result = await ordersCollection.find(query).toArray();
        res.send(result);
      } catch (err) {
        res.status(500).send({ error: 'Failed to fetch sales data' });
      }
    });

    app.patch('/payments/:id', verifyToken, async (req, res) => {
      const { id } = req.params;

      try {
        const result = await ordersCollection.updateOne(
          { _id: new ObjectId(id) },
          { $set: { paymentStatus: 'paid' } }
        );

        if (result.modifiedCount === 1) {
          res.send({ success: true });
        } else {
          res.status(404).send({ error: 'Payment not found or already paid' });
        }
      } catch (err) {
        res.status(500).send({ error: 'Failed to update payment' });
      }
    });
    // seller payment history
    // Express route example (Node.js + MongoDB)
    app.get('/order/seller-payments', verifyToken, async (req, res) => {
      try {
        const { sellerEmail, userEmail } = req.query;

        // At least one should be present
        if (!sellerEmail && !userEmail) {
          return res.status(400).send({ error: 'sellerEmail or userEmail query param is required' });
        }

        // Build query dynamically
        const query = {};
        if (sellerEmail) query.sellerEmail = sellerEmail;
        if (userEmail) query.userEmail = userEmail;

        const orders = await ordersCollection
          .find(query)
          .project({
            productName: 1,
            sellerEmail: 1,
            userEmail: 1,
            qty: 1,
            subtotal: 1,
            paymentStatus: 1,
            transactionId: 1,
            orderDate: 1
          })
          .sort({ orderDate: -1 }) // latest first
          .toArray();

        res.send(orders);
      } catch (error) {
        console.error('Error fetching payments:', error);
        res.status(500).send({ error: 'Server error while fetching payments' });
      }
    });

    //Admin utilities

    const adminUtilities = client.db('ph_assignment_12').collection('adminUtilities');

    app.post('/admin/offer-requests', verifyToken, async (req, res) => {
      const { productId, name, percentage, image, description, sellerEmail } = req.body;

      if (!productId || !percentage) {
        return res.status(400).send({ message: 'Missing required fields' });
      }

      const newOffer = {
        productId,
        percentage,
        image,
        description,
        sellerEmail,
        name,
        status: 'pending',
        isActive: false,
        requestedAt: new Date()
      };

      try {
        // 1️⃣ Push offer request to adminUtilities
        const result1 = await adminUtilities.updateOne(
          {}, // Only one document assumed
          { $push: { offerRequests: newOffer } },
          { upsert: true }
        );

        // 2️⃣ Update product discount
        const result2 = await productsCollection.updateOne(
          { _id: new ObjectId(productId) },
          { $set: { discount: percentage } } // ✅ use 'percentage'
        );

        res.send({
          success: true,
          message: 'Offer request added & product updated',
          result1,
          result2
        });
      } catch (err) {
        console.error('Error inserting offer request:', err);
        res.status(500).send({ success: false, error: 'Internal Server Error' });
      }
    });


    // GET all banner advertisements from offerRequests
    app.get('/admin/offer-requests', async (req, res) => {
      try {
        const doc = await adminUtilities.findOne({});
        const requests = doc?.offerRequests || [];
        res.send(requests);
      } catch (err) {
        console.error('Error fetching offer requests:', err);
        res.status(500).send({ error: 'Internal server error' });
      }
    });

    //patch
   app.patch('/admin/offer-requests/:productId', verifyToken, async (req, res) => {
      const { productId } = req.params;
      const { isActive } = req.body;

      try {
        const result = await adminUtilities.updateOne(
          { "offerRequests.productId": productId },
          { $set: { "offerRequests.$.isActive": isActive } }
        );

        res.send({ success: true, message: 'Offer status updated', result });
      } catch (err) {
        console.error('Error updating offer status:', err);
        res.status(500).send({ success: false, error: 'Internal Server Error' });
      }
    });

    
    // GET all categories
    app.get('/admin/categories', async (req, res) => {
      try {
        const doc = await adminUtilities.findOne({});
        res.send(doc?.categories || []);
      } catch (err) {
        console.error('Error fetching categories:', err);
        res.status(500).send({ error: 'Failed to fetch categories' });
      }
    });

    // POST a new category
    app.post('/admin/categories', verifyToken, async (req, res) => {
      const { name, image } = req.body;

      if (!name || !image) {
        return res.status(400).send({ message: 'Missing name or image' });
      }

      const newCategory = {
        _id: new ObjectId(),
        name,
        image,
      };

      try {
        const result = await adminUtilities.updateOne(
          {},
          { $push: { categories: newCategory } },
          { upsert: true }
        );
        res.send({ success: true, message: 'Category added', result });
      } catch (err) {
        console.error('Error adding category:', err);
        res.status(500).send({ error: 'Failed to add category' });
      }
    });

    // DELETE a category by its _id
    app.delete('/admin/categories/:name', verifyToken, async (req, res) => {
      const categoryId = req.params.name;

      // if (!ObjectId.isValid(categoryId)) {
      //   return res.status(400).send({ message: 'Invalid category ID' });
      // }

      try {
        const result = await adminUtilities.updateOne(
          {},
          { $pull: { categories: { name: categoryId } } }
        );
        res.send({ success: true, message: 'Category deleted', result });
      } catch (err) {
        console.error('Error deleting category:', err);
        res.status(500).send({ error: 'Failed to delete category' });
      }
    });

    //aggregation admin
    app.get('/admin/sales-summary', verifyToken, async (req, res) => {
      try {
        const result = await ordersCollection.aggregate([
          {
            $group: {
              _id: '$paymentStatus',
              totalAmount: { $sum: '$subtotal' },
              totalOrders: { $sum: 1 }
            }
          }
        ]).toArray();

        let summary = {
          totalRevenue: 0,
          totalPaid: 0,
          totalPending: 0,
          totalOrders: 0
        };

        result.forEach(r => {
          summary.totalRevenue += r.totalAmount;
          summary.totalOrders += r.totalOrders;
          if (r._id === 'paid') {
            summary.totalPaid = r.totalAmount;
          } else if (r._id === 'pending') {
            summary.totalPending = r.totalAmount;
          }
        });

        res.send(summary);

      } catch (error) {
        console.error('Error fetching sales summary:', error);
        res.status(500).send({ message: 'Internal server error' });
      }
    });

    // seller dash
    app.get('/seller/sales-summary', verifyToken, async (req, res) => {
      const { sellerEmail } = req.query;

      try {
        const orders = await ordersCollection.find({ sellerEmail }).toArray();

        let totalPaid = 0;
        let totalPending = 0;

        orders.forEach(order => {
          if (order.paymentStatus === 'paid') {
            totalPaid += order.subtotal;
          } else {
            totalPending += order.subtotal;
          }
        });

        const totalRevenue = totalPaid + totalPending;

        res.send({ totalRevenue, totalPaid, totalPending });
      } catch (err) {
        res.status(500).send({ error: 'Failed to get sales summary' });
      }
    });


    //user summary dashboard
    app.get('/user/sales-summary', verifyToken, async (req, res) => {
      const { email } = req.query;
      if (!email) return res.status(400).send({ message: 'Email is required' });

      const orders = await ordersCollection.find({ userEmail: email }).toArray();

      const totalPaid = orders
        .filter(o => o.paymentStatus === 'paid')
        .reduce((sum, o) => sum + o.subtotal, 0);

      const totalPending = orders
        .filter(o => o.paymentStatus === 'pending')
        .reduce((sum, o) => sum + o.subtotal, 0);

      const totalOrders = orders.length;

      res.send({ totalPaid, totalPending, totalOrders });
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
