package com.MJ.demo.repositorys;

import com.MJ.demo.entity.JewelleryPhoto;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;

public interface JewelleryPhotoRepository extends JpaRepository<JewelleryPhoto, Long> {
    List<JewelleryPhoto> findAllByOrderByCreatedAtDescIdDesc();
}
