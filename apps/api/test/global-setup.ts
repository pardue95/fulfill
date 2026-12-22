// The API tests run against a real MongoDB. CI starts one; locally, run for example:
//   docker run --rm -p 27017:27017 mongo:8
// and set TEST_MONGODB_URI=mongodb://localhost:27017
export default function setup() {
  if (!process.env.TEST_MONGODB_URI) {
    throw new Error(
      "TEST_MONGODB_URI is not set. Start MongoDB (for example `docker run --rm -p 27017:27017 mongo:8`) " +
        "and set TEST_MONGODB_URI=mongodb://localhost:27017",
    );
  }
}
