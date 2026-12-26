package shop;
import java.util.List;
import org.springframework.data.annotation.Id;
import org.springframework.data.mongodb.core.index.Indexed;
import org.springframework.data.mongodb.core.mapping.Document;
import org.springframework.data.mongodb.repository.MongoRepository;

@Document("users") record User(@Id String email, String passwordHash) {}
@Document("products") record Product(@Id String id, String name, int price, int stock) {}
record Item(String productId, int qty, int price) {}
@Document("orders") record Order(@Id String id, @Indexed(unique = true) String requestKey,
    String user, List<Item> items, int total, String status) {
  Order with(List<Item> i, int t, String s) { return new Order(id, requestKey, user, i, t, s); }
}
interface Users extends MongoRepository<User, String> {}
interface Orders extends MongoRepository<Order, String> {
  Order findByRequestKey(String requestKey);
  List<Order> findByUser(String user);
}
